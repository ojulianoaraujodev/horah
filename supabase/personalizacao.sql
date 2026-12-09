-- =====================================================================
-- HoraH — atualização: personalização (regras da agenda, identidade, vitrine)
-- Cole no SQL Editor do Supabase e clique em Run (pode rodar mais de uma vez).
-- =====================================================================

-- ---------- Barbearia: regras, pausa, identidade e contato ----------
alter table public.barbearias add column if not exists fuso text not null default 'America/Sao_Paulo';
alter table public.barbearias add column if not exists regras jsonb not null
  default '{"antecedencia_min": 60, "dias_max": 30, "intervalo_min": 0, "cancelar_ate_horas": 2}'::jsonb;
alter table public.barbearias add column if not exists pausa jsonb;            -- {"inicio":"12:00","fim":"13:00"} ou null
alter table public.barbearias add column if not exists cor text;               -- cor da marca (#RRGGBB) ou null = dourado HoraH
alter table public.barbearias add column if not exists tema_padrao text not null default 'auto';
alter table public.barbearias add column if not exists cena text not null default 'barbearia';
alter table public.barbearias add column if not exists boas_vindas text;
alter table public.barbearias add column if not exists instagram text;
alter table public.barbearias add column if not exists maps_url text;
alter table public.barbearias drop constraint if exists barbearias_cor_check;
alter table public.barbearias add constraint barbearias_cor_check check (cor is null or cor ~ '^#[0-9A-Fa-f]{6}$');
alter table public.barbearias drop constraint if exists barbearias_tema_check;
alter table public.barbearias add constraint barbearias_tema_check check (tema_padrao in ('auto', 'dark', 'light'));
alter table public.barbearias drop constraint if exists barbearias_cena_check;
alter table public.barbearias add constraint barbearias_cena_check check (cena in ('barbearia', 'salao', 'unhas', 'estetica'));

-- ---------- Profissional: horário próprio, serviços que faz, bio ----------
alter table public.membros add column if not exists horarios jsonb;           -- null = segue o horário da barbearia
alter table public.membros add column if not exists servicos uuid[];           -- null = faz todos os serviços
alter table public.membros add column if not exists bio text;

-- ---------- Serviço: preço "a partir de" ----------
alter table public.servicos add column if not exists preco_a_partir boolean not null default false;

-- ---------- Cliente: profissional favorito ----------
alter table public.clientes add column if not exists profissional_favorito uuid references public.membros(id) on delete set null;

-- ---------- Folgas, feriados e bloqueios de horário ----------
create table if not exists public.bloqueios (
  id              uuid primary key default gen_random_uuid(),
  barbearia_id    uuid not null references public.barbearias(id) on delete cascade,
  profissional_id uuid references public.membros(id) on delete cascade,   -- null = barbearia inteira
  inicio          timestamptz not null,
  fim             timestamptz not null,
  motivo          text,
  criado_em       timestamptz not null default now(),
  check (fim > inicio)
);
create index if not exists bloq_barb_idx on public.bloqueios(barbearia_id, inicio);
alter table public.bloqueios enable row level security;
drop policy if exists bloq_ler on public.bloqueios;
create policy bloq_ler on public.bloqueios for select using (public.eh_membro(barbearia_id));
drop policy if exists bloq_escrever on public.bloqueios;
create policy bloq_escrever on public.bloqueios for all
  using (public.pode(barbearia_id, 'editar_agenda')
         and (public.pode(barbearia_id, 'agenda_todos') or profissional_id = (public.meu_membro(barbearia_id)).id))
  with check (public.pode(barbearia_id, 'editar_agenda')
         and (public.pode(barbearia_id, 'agenda_todos') or profissional_id = (public.meu_membro(barbearia_id)).id));
grant select, insert, update, delete on public.bloqueios to authenticated;

-- ---------- Galeria de trabalhos ----------
create table if not exists public.fotos (
  id            uuid primary key default gen_random_uuid(),
  barbearia_id  uuid not null references public.barbearias(id) on delete cascade,
  url           text not null,
  legenda       text,
  ordem         int not null default 0,
  criado_em     timestamptz not null default now()
);
create index if not exists fotos_barb_idx on public.fotos(barbearia_id, ordem);
alter table public.fotos enable row level security;
drop policy if exists fotos_ler on public.fotos;
create policy fotos_ler on public.fotos for select using (true);
drop policy if exists fotos_escrever on public.fotos;
create policy fotos_escrever on public.fotos for all
  using (public.pode(barbearia_id, 'personalizar')) with check (public.pode(barbearia_id, 'personalizar'));
grant select on public.fotos to anon;
grant select, insert, update, delete on public.fotos to authenticated;

-- ---------- Profissionais no app do cliente (agora com horário, serviços, foto e bio) ----------
drop function if exists public.profissionais(uuid);
create or replace function public.profissionais(p_barbearia uuid)
returns table (id uuid, nome text, especialidade text, foto_url text, bio text, horarios jsonb, servicos uuid[])
language sql stable security definer set search_path = public as $$
  select id, nome, especialidade, foto_url, bio, horarios, servicos from membros
  where barbearia_id = p_barbearia and ativo and atende
  order by nome;
$$;
grant execute on function public.profissionais(uuid) to anon, authenticated;

-- ---------- Horários ocupados agora incluem folgas e bloqueios ----------
create or replace function public.horarios_ocupados(p_barbearia uuid, p_de timestamptz, p_ate timestamptz)
returns table (profissional_id uuid, inicio timestamptz, fim timestamptz)
language sql stable security definer set search_path = public as $$
  select profissional_id, inicio, fim from agendamentos
  where barbearia_id = p_barbearia and status <> 'cancelado' and inicio < p_ate and fim > p_de
  union all
  select profissional_id, inicio, fim from bloqueios
  where barbearia_id = p_barbearia and inicio < p_ate and fim > p_de;
$$;

-- ---------- Agendar: confere todas as regras no servidor ----------
create or replace function public.agendar(p_barbearia uuid, p_servico uuid, p_profissional uuid, p_inicio timestamptz)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  c uuid; s record; ag uuid; b public.barbearias; m public.membros;
  p_fim timestamptz; li timestamp; lf timestamp; hr jsonb; intervalo int; ant int; dmax int;
begin
  if auth.uid() is null then raise exception 'Faça login para agendar'; end if;
  select * into b from barbearias where id = p_barbearia;
  if b.id is null then raise exception 'Barbearia não encontrada'; end if;
  if not public.barbearia_liberada(b) then raise exception 'Agenda indisponível no momento'; end if;
  select id into c from clientes where barbearia_id = p_barbearia and user_id = auth.uid();
  if c is null then raise exception 'Complete seu cadastro antes de agendar'; end if;
  select * into s from servicos where id = p_servico and barbearia_id = p_barbearia and ativo;
  if s.id is null then raise exception 'Serviço indisponível'; end if;
  select * into m from membros where id = p_profissional and barbearia_id = p_barbearia and ativo and atende;
  if m.id is null then raise exception 'Profissional indisponível'; end if;
  if m.servicos is not null and not (s.id = any(m.servicos)) then raise exception '% não faz este serviço', m.nome; end if;

  ant := coalesce((b.regras ->> 'antecedencia_min')::int, 0);
  dmax := coalesce((b.regras ->> 'dias_max')::int, 365);
  intervalo := coalesce((b.regras ->> 'intervalo_min')::int, 0);
  p_fim := p_inicio + make_interval(mins => s.duracao_min);
  if p_inicio < now() + make_interval(mins => ant) then
    raise exception 'Agende com pelo menos % minutos de antecedência', ant;
  end if;
  if p_inicio > now() + make_interval(days => dmax) then
    raise exception 'A agenda abre só % dias à frente', dmax;
  end if;

  -- dentro do horário de funcionamento (do profissional ou da barbearia)
  li := p_inicio at time zone b.fuso; lf := p_fim at time zone b.fuso;
  hr := coalesce(m.horarios, b.horarios) -> extract(dow from li)::int::text;
  if hr is null or jsonb_typeof(hr) <> 'array' then raise exception 'Fechado neste dia'; end if;
  if li::date <> lf::date or li::time < (hr ->> 0)::time or lf::time > (hr ->> 1)::time then
    raise exception 'Fora do horário de atendimento';
  end if;
  -- pausa (almoço)
  if b.pausa is not null and li::time < (b.pausa ->> 'fim')::time and lf::time > (b.pausa ->> 'inicio')::time then
    raise exception 'Horário de pausa da barbearia';
  end if;
  -- folgas e bloqueios
  if exists (select 1 from bloqueios k where k.barbearia_id = p_barbearia
             and (k.profissional_id is null or k.profissional_id = m.id)
             and k.inicio < p_fim and k.fim > p_inicio) then
    raise exception 'Horário indisponível (folga ou bloqueio)';
  end if;
  -- intervalo entre clientes
  if intervalo > 0 and exists (select 1 from agendamentos a where a.profissional_id = m.id and a.status <> 'cancelado'
             and a.inicio < p_fim + make_interval(mins => intervalo) and a.fim + make_interval(mins => intervalo) > p_inicio) then
    raise exception 'Esse horário acabou de ser ocupado. Escolha outro.';
  end if;

  insert into agendamentos (barbearia_id, cliente_id, profissional_id, servico_id, servico_nome, preco, inicio, fim)
    values (p_barbearia, c, m.id, s.id, s.nome, s.preco, p_inicio, p_fim)
    returning id into ag;
  return ag;
exception when exclusion_violation then
  raise exception 'Esse horário acabou de ser ocupado. Escolha outro.';
end $$;

-- ---------- Cancelar: respeita o prazo da barbearia ----------
create or replace function public.cancelar_meu_agendamento(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare a record; h int;
begin
  select ag.*, b.regras into a from agendamentos ag join clientes c on c.id = ag.cliente_id join barbearias b on b.id = ag.barbearia_id
    where ag.id = p_id and c.user_id = auth.uid() and ag.status = 'marcado';
  if a.id is null then raise exception 'Agendamento não encontrado'; end if;
  h := coalesce((a.regras ->> 'cancelar_ate_horas')::int, 0);
  if a.inicio < now() + make_interval(hours => h) then
    raise exception 'Pela regra da barbearia, só dá para cancelar até % horas antes. Fale com ela pelo WhatsApp.', h;
  end if;
  update agendamentos set status = 'cancelado' where id = p_id;
end $$;
