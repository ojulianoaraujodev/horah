-- =====================================================================
-- HoraH — banco de dados (Supabase / Postgres)
-- Cole este arquivo inteiro no SQL Editor do Supabase e clique em Run.
-- Pode rodar de novo sem problema: ele não apaga dados existentes.
-- =====================================================================

create extension if not exists btree_gist;

-- ---------------------------------------------------------------------
-- Barbearias / salões (cada uma é um "inquilino" separado)
-- ---------------------------------------------------------------------
create table if not exists public.barbearias (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) between 3 and 40),
  nome          text not null check (length(nome) between 2 and 80),
  endereco      text,
  whatsapp      text,
  capa_url      text,
  logo_url      text,
  plano         text not null default 'essencial' check (plano in ('essencial', 'profissional')),
  teste_ate     timestamptz not null default (now() + interval '3 days'),
  assinatura_ativa boolean not null default false,
  horarios      jsonb not null default '{
    "0": null,
    "1": null,
    "2": ["09:00", "19:00"],
    "3": ["09:00", "19:00"],
    "4": ["09:00", "19:00"],
    "5": ["09:00", "20:00"],
    "6": ["08:00", "18:00"]
  }'::jsonb,
  permissoes    jsonb not null default '{
    "admin":    {"agenda_todos": true,  "editar_agenda": true, "clientes": true,  "servicos": true,  "personalizar": true,  "equipe": true,  "caixa": false, "whatsapp": true},
    "barbeiro": {"agenda_todos": false, "editar_agenda": true, "clientes": false, "servicos": false, "personalizar": false, "equipe": false, "caixa": false, "whatsapp": true},
    "recepcao": {"agenda_todos": true,  "editar_agenda": true, "clientes": true,  "servicos": false, "personalizar": false, "equipe": false, "caixa": false, "whatsapp": false}
  }'::jsonb,
  criado_em     timestamptz not null default now()
);

-- garante o teste de 3 dias mesmo se a tabela já existia
alter table public.barbearias alter column teste_ate set default (now() + interval '3 days');

-- ---------------------------------------------------------------------
-- Equipe: Dono, Administrador, Barbeiro, Recepção
-- (convite por e-mail: user_id fica vazio até a pessoa entrar)
-- ---------------------------------------------------------------------
create table if not exists public.membros (
  id            uuid primary key default gen_random_uuid(),
  barbearia_id  uuid not null references public.barbearias(id) on delete cascade,
  user_id       uuid references auth.users(id) on delete set null,
  email         text not null,
  nome          text not null,
  papel         text not null check (papel in ('dono', 'admin', 'barbeiro', 'recepcao')),
  atende        boolean not null default false,   -- aparece como profissional na agenda
  especialidade text,
  foto_url      text,
  ativo         boolean not null default true,
  criado_em     timestamptz not null default now(),
  unique (barbearia_id, email)
);
create index if not exists membros_user_idx on public.membros(user_id);

-- ---------------------------------------------------------------------
-- Serviços
-- ---------------------------------------------------------------------
create table if not exists public.servicos (
  id            uuid primary key default gen_random_uuid(),
  barbearia_id  uuid not null references public.barbearias(id) on delete cascade,
  nome          text not null,
  duracao_min   int  not null check (duracao_min between 5 and 600),
  preco         numeric(10,2) not null default 0 check (preco >= 0),
  imagem_url    text,               -- vazio = imagem padrão da HoraH
  icone         text not null default 'tesoura' check (icone in ('tesoura', 'navalha', 'brilho')),
  ativo         boolean not null default true,
  ordem         int not null default 0,
  criado_em     timestamptz not null default now()
);
create index if not exists servicos_barb_idx on public.servicos(barbearia_id);

-- ---------------------------------------------------------------------
-- Clientes (um cadastro por barbearia; entram com Google)
-- ---------------------------------------------------------------------
create table if not exists public.clientes (
  id            uuid primary key default gen_random_uuid(),
  barbearia_id  uuid not null references public.barbearias(id) on delete cascade,
  user_id       uuid references auth.users(id) on delete set null,
  nome          text not null,
  email         text,
  telefone      text,
  nascimento    date,
  criado_em     timestamptz not null default now(),
  unique (barbearia_id, user_id)
);
create index if not exists clientes_barb_idx on public.clientes(barbearia_id);

-- ---------------------------------------------------------------------
-- Agendamentos
-- ---------------------------------------------------------------------
create table if not exists public.agendamentos (
  id              uuid primary key default gen_random_uuid(),
  barbearia_id    uuid not null references public.barbearias(id) on delete cascade,
  cliente_id      uuid not null references public.clientes(id) on delete cascade,
  profissional_id uuid not null references public.membros(id) on delete restrict,
  servico_id      uuid references public.servicos(id) on delete set null,
  servico_nome    text not null,
  preco           numeric(10,2) not null default 0,
  inicio          timestamptz not null,
  fim             timestamptz not null,
  status          text not null default 'marcado' check (status in ('marcado', 'concluido', 'cancelado', 'falta')),
  observacao      text,
  criado_em       timestamptz not null default now(),
  check (fim > inicio)
);
create index if not exists ag_barb_inicio_idx on public.agendamentos(barbearia_id, inicio);
create index if not exists ag_prof_idx on public.agendamentos(profissional_id);

-- Impede dois horários sobrepostos para o mesmo profissional
do $$ begin
  alter table public.agendamentos add constraint ag_sem_conflito
    exclude using gist (profissional_id with =, tstzrange(inicio, fim) with &&)
    where (status <> 'cancelado');
exception when duplicate_object or duplicate_table then null; end $$;

-- =====================================================================
-- Funções de permissão (usadas pelas regras de segurança abaixo)
-- =====================================================================
create or replace function public.meu_membro(b uuid)
returns public.membros language sql stable security definer set search_path = public as $$
  select * from public.membros
  where barbearia_id = b and user_id = auth.uid() and ativo
  limit 1;
$$;

create or replace function public.meu_papel(b uuid)
returns text language sql stable security definer set search_path = public as $$
  select papel from public.membros
  where barbearia_id = b and user_id = auth.uid() and ativo
  limit 1;
$$;

create or replace function public.eh_membro(b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.meu_papel(b) is not null;
$$;

-- pode(barbearia, 'caixa') -> o Dono sempre pode; os outros papéis seguem a tabela de permissões
create or replace function public.pode(b uuid, perm text)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when public.meu_papel(b) is null then false
    when public.meu_papel(b) = 'dono' then true
    else coalesce((select (permissoes -> public.meu_papel(b) ->> perm)::boolean
                   from public.barbearias where id = b), false)
  end;
$$;

-- Auxiliares (evitam que as regras de clientes e agendamentos se chamem em círculo)
create or replace function public.sou_o_cliente(c uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.clientes where id = c and user_id = auth.uid());
$$;

create or replace function public.atendo_cliente(c uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.agendamentos a join public.membros m on m.id = a.profissional_id
    where a.cliente_id = c and m.user_id = auth.uid() and m.ativo
  );
$$;

-- =====================================================================
-- Regras de segurança (RLS): cada um só vê o que o papel permite
-- =====================================================================
alter table public.barbearias  enable row level security;
alter table public.membros     enable row level security;
alter table public.servicos    enable row level security;
alter table public.clientes    enable row level security;
alter table public.agendamentos enable row level security;

-- Barbearias: página pública (nome, capa, horários) é visível a todos
drop policy if exists barb_ler on public.barbearias;
create policy barb_ler on public.barbearias for select using (true);
drop policy if exists barb_editar on public.barbearias;
create policy barb_editar on public.barbearias for update
  using (public.pode(id, 'personalizar')) with check (public.pode(id, 'personalizar'));

-- Membros: a equipe vê a própria equipe; quem pode "equipe" gerencia
drop policy if exists memb_ler on public.membros;
create policy memb_ler on public.membros for select using (public.eh_membro(barbearia_id));
drop policy if exists memb_criar on public.membros;
create policy memb_criar on public.membros for insert
  with check (public.pode(barbearia_id, 'equipe') and papel <> 'dono');
drop policy if exists memb_editar on public.membros;
create policy memb_editar on public.membros for update
  using (public.pode(barbearia_id, 'equipe') and papel <> 'dono')
  with check (public.pode(barbearia_id, 'equipe') and papel <> 'dono');
drop policy if exists memb_apagar on public.membros;
create policy memb_apagar on public.membros for delete
  using (public.pode(barbearia_id, 'equipe') and papel <> 'dono');

-- Serviços: ativos são públicos; quem pode "servicos" edita
drop policy if exists serv_ler on public.servicos;
create policy serv_ler on public.servicos for select using (ativo or public.eh_membro(barbearia_id));
drop policy if exists serv_escrever on public.servicos;
create policy serv_escrever on public.servicos for all
  using (public.pode(barbearia_id, 'servicos')) with check (public.pode(barbearia_id, 'servicos'));

-- Clientes: o próprio cliente; a equipe com permissão "clientes";
-- e o profissional vê os clientes que agendaram com ele (para o botão de WhatsApp)
drop policy if exists cli_ler on public.clientes;
create policy cli_ler on public.clientes for select using (
  user_id = auth.uid()
  or public.pode(barbearia_id, 'clientes')
  or public.atendo_cliente(id)
);
drop policy if exists cli_criar on public.clientes;
create policy cli_criar on public.clientes for insert with check (
  user_id = auth.uid() or public.pode(barbearia_id, 'clientes')
);
drop policy if exists cli_editar on public.clientes;
create policy cli_editar on public.clientes for update
  using (user_id = auth.uid() or public.pode(barbearia_id, 'clientes'))
  with check (user_id = auth.uid() or public.pode(barbearia_id, 'clientes'));

-- Agendamentos: cliente vê os seus; equipe vê todos ou só os próprios, conforme o papel
drop policy if exists ag_ler on public.agendamentos;
create policy ag_ler on public.agendamentos for select using (
  public.sou_o_cliente(cliente_id)
  or public.pode(barbearia_id, 'agenda_todos')
  or profissional_id = (public.meu_membro(barbearia_id)).id
);
drop policy if exists ag_equipe_criar on public.agendamentos;
create policy ag_equipe_criar on public.agendamentos for insert with check (
  public.pode(barbearia_id, 'editar_agenda')
  and (public.pode(barbearia_id, 'agenda_todos') or profissional_id = (public.meu_membro(barbearia_id)).id)
);
drop policy if exists ag_equipe_editar on public.agendamentos;
create policy ag_equipe_editar on public.agendamentos for update
  using (public.pode(barbearia_id, 'editar_agenda')
         and (public.pode(barbearia_id, 'agenda_todos') or profissional_id = (public.meu_membro(barbearia_id)).id))
  with check (public.pode(barbearia_id, 'editar_agenda')
         and (public.pode(barbearia_id, 'agenda_todos') or profissional_id = (public.meu_membro(barbearia_id)).id));
-- (clientes agendam e cancelam pelas funções abaixo, que conferem tudo)

-- =====================================================================
-- Funções chamadas pelo app
-- =====================================================================

-- Dono cria a barbearia (começa com 7 dias de teste)
create or replace function public.criar_barbearia(p_nome text, p_slug text, p_plano text default 'essencial')
returns uuid language plpgsql security definer set search_path = public as $$
declare b uuid; u record;
begin
  if auth.uid() is null then raise exception 'Faça login primeiro'; end if;
  select id, email, coalesce(raw_user_meta_data->>'full_name', raw_user_meta_data->>'name', email) as nome
    into u from auth.users where id = auth.uid();
  insert into barbearias (nome, slug, plano) values (p_nome, lower(p_slug), p_plano) returning id into b;
  insert into membros (barbearia_id, user_id, email, nome, papel, atende)
    values (b, auth.uid(), lower(u.email), u.nome, 'dono', true);
  insert into servicos (barbearia_id, nome, duracao_min, preco, icone, ordem) values
    (b, 'Corte', 45, 0, 'tesoura', 1),
    (b, 'Barba', 30, 0, 'navalha', 2),
    (b, 'Corte + Barba', 75, 0, 'tesoura', 3);
  return b;
end $$;

-- Liga convites ao usuário quando ele entra pela primeira vez
create or replace function public.aceitar_convites()
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update membros set user_id = auth.uid()
  where user_id is null and lower(email) = lower(auth.jwt() ->> 'email');
  get diagnostics n = row_count;
  return n;
end $$;

-- Barbearias em que o usuário logado trabalha (para a área do negócio)
create or replace function public.minhas_barbearias()
returns table (id uuid, slug text, nome text, papel text)
language sql stable security definer set search_path = public as $$
  select b.id, b.slug, b.nome, m.papel
  from membros m join barbearias b on b.id = m.barbearia_id
  where m.user_id = auth.uid() and m.ativo;
$$;

-- Profissionais visíveis no app do cliente (sem e-mail)
create or replace function public.profissionais(p_barbearia uuid)
returns table (id uuid, nome text, especialidade text, foto_url text)
language sql stable security definer set search_path = public as $$
  select id, nome, especialidade, foto_url from membros
  where barbearia_id = p_barbearia and ativo and atende
  order by nome;
$$;

-- Horários ocupados de um dia (sem mostrar quem agendou)
create or replace function public.horarios_ocupados(p_barbearia uuid, p_de timestamptz, p_ate timestamptz)
returns table (profissional_id uuid, inicio timestamptz, fim timestamptz)
language sql stable security definer set search_path = public as $$
  select profissional_id, inicio, fim from agendamentos
  where barbearia_id = p_barbearia and status <> 'cancelado'
    and inicio < p_ate and fim > p_de;
$$;

-- Cliente agenda para si mesmo
create or replace function public.agendar(p_barbearia uuid, p_servico uuid, p_profissional uuid, p_inicio timestamptz)
returns uuid language plpgsql security definer set search_path = public as $$
declare c uuid; s record; ag uuid; b record;
begin
  if auth.uid() is null then raise exception 'Faça login para agendar'; end if;
  select * into b from barbearias where id = p_barbearia;
  if b.id is null then raise exception 'Barbearia não encontrada'; end if;
  if not b.assinatura_ativa and b.teste_ate < now() then raise exception 'Agenda indisponível no momento'; end if;
  if p_inicio < now() then raise exception 'Escolha um horário futuro'; end if;
  select id into c from clientes where barbearia_id = p_barbearia and user_id = auth.uid();
  if c is null then raise exception 'Complete seu cadastro antes de agendar'; end if;
  select * into s from servicos where id = p_servico and barbearia_id = p_barbearia and ativo;
  if s.id is null then raise exception 'Serviço indisponível'; end if;
  if not exists (select 1 from membros where id = p_profissional and barbearia_id = p_barbearia and ativo and atende) then
    raise exception 'Profissional indisponível';
  end if;
  insert into agendamentos (barbearia_id, cliente_id, profissional_id, servico_id, servico_nome, preco, inicio, fim)
    values (p_barbearia, c, p_profissional, s.id, s.nome, s.preco, p_inicio, p_inicio + make_interval(mins => s.duracao_min))
    returning id into ag;
  return ag;
exception when exclusion_violation then
  raise exception 'Esse horário acabou de ser ocupado. Escolha outro.';
end $$;

-- Cliente cancela o próprio horário
create or replace function public.cancelar_meu_agendamento(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update agendamentos a set status = 'cancelado'
  from clientes c
  where a.id = p_id and c.id = a.cliente_id and c.user_id = auth.uid() and a.status = 'marcado';
  if not found then raise exception 'Agendamento não encontrado'; end if;
end $$;

-- Limite de profissionais por plano: Essencial até 6 (R$ 79), Profissional 7 ou mais (R$ 99)
create or replace function public.checar_limite_plano()
returns trigger language plpgsql security definer set search_path = public as $$
declare lim int; n int;
begin
  if new.atende and new.ativo then
    select case plano when 'profissional' then null else 6 end into lim from barbearias where id = new.barbearia_id;
    if lim is null then return new; end if;
    select count(*) into n from membros
      where barbearia_id = new.barbearia_id and atende and ativo and id <> new.id;
    if n >= lim then
      raise exception 'Seu plano permite até % profissionais. Mude de plano para adicionar mais.', lim;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists limite_plano on public.membros;
create trigger limite_plano before insert or update on public.membros
  for each row execute function public.checar_limite_plano();

-- Só o Dono muda permissões, plano e assinatura
create or replace function public.proteger_barbearia()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (new.permissoes is distinct from old.permissoes) and coalesce(public.meu_papel(old.id), '') <> 'dono' then
    raise exception 'Só o Dono pode alterar permissões';
  end if;
  if (new.plano is distinct from old.plano or new.teste_ate is distinct from old.teste_ate
      or new.assinatura_ativa is distinct from old.assinatura_ativa or new.slug is distinct from old.slug)
     and auth.uid() is not null and coalesce(public.meu_papel(old.id), '') <> 'dono' then
    raise exception 'Só o Dono pode alterar plano e link';
  end if;
  if (new.teste_ate is distinct from old.teste_ate or new.assinatura_ativa is distinct from old.assinatura_ativa)
     and auth.uid() is not null then
    raise exception 'Teste e assinatura são controlados pela HoraH';
  end if;
  return new;
end $$;
drop trigger if exists proteger_barbearia on public.barbearias;
create trigger proteger_barbearia before update on public.barbearias
  for each row execute function public.proteger_barbearia();

-- Permissões de execução
grant execute on function public.criar_barbearia(text, text, text), public.aceitar_convites(),
  public.minhas_barbearias(), public.agendar(uuid, uuid, uuid, timestamptz),
  public.cancelar_meu_agendamento(uuid) to authenticated;
grant execute on function public.profissionais(uuid),
  public.horarios_ocupados(uuid, timestamptz, timestamptz) to anon, authenticated;

-- =====================================================================
-- Fotos (capa, logo, serviços): leitura pública, envio só por quem pode personalizar
-- Caminho do arquivo: <id da barbearia>/<nome do arquivo>
-- =====================================================================
insert into storage.buckets (id, name, public) values ('imagens', 'imagens', true)
  on conflict (id) do nothing;

drop policy if exists img_ler on storage.objects;
create policy img_ler on storage.objects for select using (bucket_id = 'imagens');
drop policy if exists img_enviar on storage.objects;
create policy img_enviar on storage.objects for insert to authenticated with check (
  bucket_id = 'imagens'
  and (public.pode(((storage.foldername(name))[1])::uuid, 'personalizar')
       or public.pode(((storage.foldername(name))[1])::uuid, 'servicos'))
);
drop policy if exists img_trocar on storage.objects;
create policy img_trocar on storage.objects for update to authenticated using (
  bucket_id = 'imagens'
  and (public.pode(((storage.foldername(name))[1])::uuid, 'personalizar')
       or public.pode(((storage.foldername(name))[1])::uuid, 'servicos'))
);
drop policy if exists img_apagar on storage.objects;
create policy img_apagar on storage.objects for delete to authenticated using (
  bucket_id = 'imagens'
  and (public.pode(((storage.foldername(name))[1])::uuid, 'personalizar')
       or public.pode(((storage.foldername(name))[1])::uuid, 'servicos'))
);

-- =====================================================================
-- Acesso pela API do app (as regras de segurança acima continuam valendo)
-- Visitante sem login: só lê a página pública da barbearia e os serviços
-- =====================================================================
grant usage on schema public to anon, authenticated;
grant select on public.barbearias, public.servicos to anon;
grant select, insert, update, delete on
  public.barbearias, public.membros, public.servicos, public.clientes, public.agendamentos
  to authenticated;


-- =====================================================================
-- HoraH — atualização: página de administrador + validade da assinatura
-- Cole no SQL Editor do Supabase e clique em Run (pode rodar mais de uma vez).
-- =====================================================================

-- Validade do pagamento e anotações internas
alter table public.barbearias add column if not exists pago_ate timestamptz;
alter table public.barbearias add column if not exists obs_admin text;

-- Administradores da HoraH (só quem está aqui abre a página #/admin)
create table if not exists public.horah_admins (email text primary key);
alter table public.horah_admins enable row level security;
insert into public.horah_admins (email) values ('ojulianoaraujodev@gmail.com') on conflict do nothing;

create or replace function public.eh_admin_horah()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from horah_admins where lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));
$$;

-- A agenda online fica aberta se: está no teste, ou a assinatura está ativa e não venceu
create or replace function public.barbearia_liberada(b public.barbearias)
returns boolean language sql stable as $$
  select b.teste_ate > now()
      or (b.assinatura_ativa and (b.pago_ate is null or b.pago_ate > now()));
$$;

-- Agendar passa a respeitar a validade
create or replace function public.agendar(p_barbearia uuid, p_servico uuid, p_profissional uuid, p_inicio timestamptz)
returns uuid language plpgsql security definer set search_path = public as $$
declare c uuid; s record; ag uuid; b public.barbearias;
begin
  if auth.uid() is null then raise exception 'Faça login para agendar'; end if;
  select * into b from barbearias where id = p_barbearia;
  if b.id is null then raise exception 'Barbearia não encontrada'; end if;
  if not public.barbearia_liberada(b) then raise exception 'Agenda indisponível no momento'; end if;
  if p_inicio < now() then raise exception 'Escolha um horário futuro'; end if;
  select id into c from clientes where barbearia_id = p_barbearia and user_id = auth.uid();
  if c is null then raise exception 'Complete seu cadastro antes de agendar'; end if;
  select * into s from servicos where id = p_servico and barbearia_id = p_barbearia and ativo;
  if s.id is null then raise exception 'Serviço indisponível'; end if;
  if not exists (select 1 from membros where id = p_profissional and barbearia_id = p_barbearia and ativo and atende) then
    raise exception 'Profissional indisponível';
  end if;
  insert into agendamentos (barbearia_id, cliente_id, profissional_id, servico_id, servico_nome, preco, inicio, fim)
    values (p_barbearia, c, p_profissional, s.id, s.nome, s.preco, p_inicio, p_inicio + make_interval(mins => s.duracao_min))
    returning id into ag;
  return ag;
exception when exclusion_violation then
  raise exception 'Esse horário acabou de ser ocupado. Escolha outro.';
end $$;

-- Proteção: só a HoraH (admin ou o sistema de pagamento) mexe em teste, assinatura e validade
create or replace function public.proteger_barbearia()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.eh_admin_horah() then return new; end if;
  if (new.permissoes is distinct from old.permissoes) and coalesce(public.meu_papel(old.id), '') <> 'dono' then
    raise exception 'Só o Dono pode alterar permissões';
  end if;
  if (new.plano is distinct from old.plano or new.slug is distinct from old.slug)
     and coalesce(public.meu_papel(old.id), '') <> 'dono' then
    raise exception 'Só o Dono pode alterar plano e link';
  end if;
  if new.teste_ate is distinct from old.teste_ate or new.assinatura_ativa is distinct from old.assinatura_ativa
     or new.pago_ate is distinct from old.pago_ate or new.obs_admin is distinct from old.obs_admin then
    raise exception 'Teste e assinatura são controlados pela HoraH';
  end if;
  return new;
end $$;

-- Lista para a página de administrador
drop function if exists public.admin_listar();
create or replace function public.admin_listar()
returns table (id uuid, slug text, nome text, plano text, teste_ate timestamptz, assinatura_ativa boolean,
               pago_ate timestamptz, obs_admin text, criado_em timestamptz, dono_email text, dono_nome text,
               profissionais bigint, clientes bigint, agendamentos_30d bigint, liberada boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.eh_admin_horah() then raise exception 'Acesso restrito à administração da HoraH'; end if;
  return query
    select b.id, b.slug, b.nome, b.plano, b.teste_ate, b.assinatura_ativa, b.pago_ate, b.obs_admin, b.criado_em,
           d.email, d.nome,
           (select count(*) from membros m where m.barbearia_id = b.id and m.atende and m.ativo),
           (select count(*) from clientes c where c.barbearia_id = b.id),
           (select count(*) from agendamentos a where a.barbearia_id = b.id and a.criado_em > now() - interval '30 days'),
           public.barbearia_liberada(b)
    from barbearias b
    left join lateral (select m2.email, m2.nome from membros m2 where m2.barbearia_id = b.id and m2.papel = 'dono' order by m2.criado_em limit 1) d on true
    order by b.criado_em desc;
end $$;

-- Ações da página de administrador
create or replace function public.admin_definir(p_id uuid, p_acao text, p_plano text default null, p_obs text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.eh_admin_horah() then raise exception 'Acesso restrito à administração da HoraH'; end if;
  if p_acao = 'mes' then
    update barbearias set assinatura_ativa = true,
      pago_ate = greatest(coalesce(pago_ate, now()), now()) + interval '1 month' where id = p_id;
  elsif p_acao = 'sem_prazo' then
    update barbearias set assinatura_ativa = true, pago_ate = null where id = p_id;
  elsif p_acao = 'teste7' then
    update barbearias set teste_ate = greatest(teste_ate, now()) + interval '7 days' where id = p_id;
  elsif p_acao = 'pausar' then
    update barbearias set assinatura_ativa = false, pago_ate = null, teste_ate = least(teste_ate, now()) where id = p_id;
  elsif p_acao = 'plano' then
    update barbearias set plano = p_plano where id = p_id;
  elsif p_acao = 'obs' then
    update barbearias set obs_admin = nullif(trim(p_obs), '') where id = p_id;
  else
    raise exception 'Ação desconhecida';
  end if;
end $$;

grant execute on function public.admin_listar(), public.admin_definir(uuid, text, text, text), public.eh_admin_horah() to authenticated;


-- =====================================================================
-- HoraH — atualização: categorias e novos ícones de serviços
-- Cole no SQL Editor do Supabase e clique em Run (pode rodar mais de uma vez).
-- =====================================================================
alter table public.servicos add column if not exists categoria text;

alter table public.servicos drop constraint if exists servicos_icone_check;
alter table public.servicos add constraint servicos_icone_check check (icone in (
  'tesoura', 'navalha', 'brilho', 'pente', 'pincel', 'sobrancelha', 'cilios',
  'secador', 'cachos', 'unhas', 'gota', 'maquiagem'
));

-- Organiza os serviços que vieram de fábrica
update public.servicos set categoria = 'Cabelo' where categoria is null and nome in ('Corte');
update public.servicos set categoria = 'Barba' where categoria is null and nome in ('Barba', 'Corte + Barba');


-- =====================================================================
-- HoraH — atualização: caixa completo
-- Cole no SQL Editor do Supabase e clique em Run (pode rodar mais de uma vez).
-- =====================================================================

-- Pagamento registrado ao concluir um atendimento
alter table public.agendamentos add column if not exists valor_pago numeric(10,2);
alter table public.agendamentos add column if not exists forma_pagamento text;
alter table public.agendamentos add column if not exists pago_em timestamptz;
alter table public.agendamentos drop constraint if exists agendamentos_forma_check;
alter table public.agendamentos add constraint agendamentos_forma_check
  check (forma_pagamento is null or forma_pagamento in ('pix', 'dinheiro', 'credito', 'debito', 'outro'));

-- Comissão de cada profissional (em %)
alter table public.membros add column if not exists comissao_pct numeric(5,2) not null default 0;
alter table public.membros drop constraint if exists membros_comissao_check;
alter table public.membros add constraint membros_comissao_check check (comissao_pct between 0 and 100);

-- Entradas avulsas, saídas (despesas, comissões pagas) e retiradas do caixa
create table if not exists public.lancamentos (
  id              uuid primary key default gen_random_uuid(),
  barbearia_id    uuid not null references public.barbearias(id) on delete cascade,
  tipo            text not null check (tipo in ('entrada', 'saida', 'retirada')),
  categoria       text not null default 'Outros',
  descricao       text,
  valor           numeric(10,2) not null check (valor > 0),
  forma_pagamento text check (forma_pagamento is null or forma_pagamento in ('pix', 'dinheiro', 'credito', 'debito', 'outro')),
  data            timestamptz not null default now(),
  profissional_id uuid references public.membros(id) on delete set null,
  criado_por      uuid references auth.users(id) on delete set null default auth.uid(),
  criado_em       timestamptz not null default now()
);
create index if not exists lanc_barb_data_idx on public.lancamentos(barbearia_id, data);

alter table public.lancamentos enable row level security;
drop policy if exists lanc_ler on public.lancamentos;
create policy lanc_ler on public.lancamentos for select using (public.pode(barbearia_id, 'caixa'));
drop policy if exists lanc_escrever on public.lancamentos;
create policy lanc_escrever on public.lancamentos for all
  using (public.pode(barbearia_id, 'caixa')) with check (public.pode(barbearia_id, 'caixa'));

grant select, insert, update, delete on public.lancamentos to authenticated;

-- O Dono pode editar o próprio cadastro (ex.: comissão, se ele atende)
drop policy if exists memb_dono_proprio on public.membros;
create policy memb_dono_proprio on public.membros for update
  using (user_id = auth.uid() and papel = 'dono') with check (user_id = auth.uid() and papel = 'dono');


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


-- =====================================================================
-- HoraH — atualização: limite de horários futuros por cliente
-- Regra "max_futuros" em barbearias.regras (padrão 2; 0 = sem limite).
-- Pode rodar mais de uma vez.
-- =====================================================================

-- ---------- Agendar: confere todas as regras no servidor ----------
create or replace function public.agendar(p_barbearia uuid, p_servico uuid, p_profissional uuid, p_inicio timestamptz)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  c uuid; s record; ag uuid; b public.barbearias; m public.membros;
  p_fim timestamptz; li timestamp; lf timestamp; hr jsonb; intervalo int; ant int; dmax int; maxf int; qtd int;
begin
  if auth.uid() is null then raise exception 'Faça login para agendar'; end if;
  select * into b from barbearias where id = p_barbearia;
  if b.id is null then raise exception 'Barbearia não encontrada'; end if;
  if not public.barbearia_liberada(b) then raise exception 'Agenda indisponível no momento'; end if;
  select id into c from clientes where barbearia_id = p_barbearia and user_id = auth.uid();
  if c is null then raise exception 'Complete seu cadastro antes de agendar'; end if;
  -- limite de horários futuros por cliente (evita abuso); trava por cliente contra pedidos simultâneos
  maxf := coalesce((b.regras ->> 'max_futuros')::int, 2);
  if maxf > 0 then
    perform pg_advisory_xact_lock(hashtext('ag:' || c::text));
    select count(*) into qtd from agendamentos where cliente_id = c and status = 'marcado' and inicio > now();
    if qtd >= maxf then
      raise exception 'Você já tem % horário% marcado%. Para marcar outro, cancele um em "Meus horários" ou aguarde o atendimento.',
        qtd, case when qtd > 1 then 's' else '' end, case when qtd > 1 then 's' else '' end;
    end if;
  end if;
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



-- =====================================================================
-- HoraH — atualização: liberação automática pela Kiwify
-- A função "kiwify" (Edge Function) recebe os avisos da Kiwify e chama kiwify_receber.
-- Pode rodar mais de uma vez.
-- =====================================================================

create table if not exists public.kiwify_eventos (
  id                bigserial primary key,
  recebido_em       timestamptz not null default now(),
  evento            text,
  status            text,
  email             text,
  produto           text,
  plano             text,
  pedido_id         text,
  assinatura_id     text,
  proximo_pagamento timestamptz,
  valido            boolean not null default false,
  barbearia_id      uuid references public.barbearias(id) on delete set null,
  resultado         text,
  payload           jsonb
);
create index if not exists kiw_email_idx on public.kiwify_eventos (lower(email), recebido_em desc);
alter table public.kiwify_eventos enable row level security;   -- sem políticas: só o sistema e o admin (por função) acessam

-- A trava de assinatura passa a aceitar o sistema de pagamento (só dentro de kiwify_aplicar)
create or replace function public.proteger_barbearia()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.eh_admin_horah() or current_setting('horah.sistema', true) = 'on' then return new; end if;
  if (new.permissoes is distinct from old.permissoes) and coalesce(public.meu_papel(old.id), '') <> 'dono' then
    raise exception 'Só o Dono pode alterar permissões';
  end if;
  if (new.plano is distinct from old.plano or new.slug is distinct from old.slug)
     and coalesce(public.meu_papel(old.id), '') <> 'dono' then
    raise exception 'Só o Dono pode alterar plano e link';
  end if;
  if new.teste_ate is distinct from old.teste_ate or new.assinatura_ativa is distinct from old.assinatura_ativa
     or new.pago_ate is distinct from old.pago_ate or new.obs_admin is distinct from old.obs_admin then
    raise exception 'Teste e assinatura são controlados pela HoraH';
  end if;
  return new;
end $$;

-- Aplica um aviso da Kiwify à barbearia do comprador (dono com o mesmo e-mail)
create or replace function public.kiwify_aplicar(p_id bigint)
returns text language plpgsql security definer set search_path = public as $$
declare ev public.kiwify_eventos; b uuid; res text; validade timestamptz;
begin
  select * into ev from kiwify_eventos where id = p_id;
  if ev.id is null then return 'evento não encontrado'; end if;
  if not ev.valido then
    update kiwify_eventos set resultado = 'ignorado: assinatura do aviso inválida' where id = p_id;
    return 'ignorado';
  end if;
  select m.barbearia_id into b from membros m join barbearias x on x.id = m.barbearia_id
    where m.papel = 'dono' and lower(m.email) = lower(ev.email)
    order by x.criado_em desc limit 1;
  if b is null then
    update kiwify_eventos set resultado = 'aguardando: comprador ainda não criou a barbearia' where id = p_id;
    return 'aguardando';
  end if;

  perform set_config('horah.sistema', 'on', true);   -- libera a trava de assinatura só nesta operação
  if ev.evento in ('order_approved', 'subscription_renewed') or ev.status = 'paid' then
    -- vale até a próxima cobrança + 3 dias de folga (ou 1 mês, se a Kiwify não informar)
    validade := coalesce(ev.proximo_pagamento, now() + interval '1 month') + interval '3 days';
    update barbearias set assinatura_ativa = true,
      plano = coalesce(ev.plano, plano),
      pago_ate = greatest(coalesce(pago_ate, now()), validade)
      where id = b;
    res := 'liberada até ' || to_char(validade at time zone 'America/Sao_Paulo', 'DD/MM/YYYY');
  elsif ev.evento in ('order_refunded', 'chargeback') or ev.status in ('refunded', 'chargedback') then
    update barbearias set assinatura_ativa = false, pago_ate = now() where id = b;
    res := 'pausada (reembolso ou chargeback)';
  elsif ev.evento = 'subscription_canceled' then
    res := 'cancelada: continua liberada até o fim do período já pago';
  elsif ev.evento = 'subscription_late' then
    res := 'atrasada: pausa sozinha quando vencer o período pago';
  else
    res := 'sem ação para este evento';
  end if;
  perform set_config('horah.sistema', 'off', true);
  update kiwify_eventos set barbearia_id = b, resultado = res where id = p_id;
  return res;
end $$;

-- Recebe o aviso (chamada só pela Edge Function, com a chave de serviço)
create or replace function public.kiwify_receber(p_payload jsonb, p_valido boolean)
returns text language plpgsql security definer set search_path = public as $$
declare o jsonb := coalesce(p_payload -> 'order', p_payload); novo bigint; nome text;
begin
  nome := coalesce(o #>> '{Product,product_name}', o ->> 'product_name', '');
  insert into kiwify_eventos (evento, status, email, produto, plano, pedido_id, assinatura_id, proximo_pagamento, valido, payload)
  values (
    o ->> 'webhook_event_type',
    o ->> 'order_status',
    lower(coalesce(o #>> '{Customer,email}', o ->> 'email')),
    nome,
    case when nome ilike '%profissional%' then 'profissional' when nome ilike '%essencial%' then 'essencial' end,
    o ->> 'order_id',
    coalesce(o ->> 'subscription_id', o #>> '{Subscription,id}'),
    nullif(o #>> '{Subscription,next_payment}', '')::timestamptz,
    p_valido,
    p_payload
  ) returning id into novo;
  return public.kiwify_aplicar(novo);
exception when others then
  -- nunca perde o aviso: guarda mesmo se algum campo vier num formato inesperado
  insert into kiwify_eventos (valido, resultado, payload) values (p_valido, 'erro ao ler: ' || sqlerrm, p_payload);
  return 'erro';
end $$;

revoke all on function public.kiwify_receber(jsonb, boolean), public.kiwify_aplicar(bigint) from public, anon, authenticated;
grant execute on function public.kiwify_receber(jsonb, boolean), public.kiwify_aplicar(bigint) to service_role;

-- Quem pagou antes de criar a barbearia: libera assim que ela for criada
create or replace function public.kiwify_ao_criar_dono()
returns trigger language plpgsql security definer set search_path = public as $$
declare ev bigint;
begin
  if new.papel <> 'dono' then return new; end if;
  select id into ev from kiwify_eventos
    where valido and barbearia_id is null and lower(email) = lower(new.email)
      and (evento in ('order_approved', 'subscription_renewed') or status = 'paid')
    order by recebido_em desc limit 1;
  if ev is not null then perform public.kiwify_aplicar(ev); end if;
  return new;
end $$;
drop trigger if exists kiwify_dono on public.membros;
create trigger kiwify_dono after insert on public.membros for each row execute function public.kiwify_ao_criar_dono();

-- Lista para a página de administrador
create or replace function public.admin_kiwify()
returns table (id bigint, recebido_em timestamptz, evento text, status text, email text, produto text, plano text,
               valido boolean, barbearia text, resultado text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.eh_admin_horah() then raise exception 'Acesso restrito à administração da HoraH'; end if;
  return query
    select k.id, k.recebido_em, k.evento, k.status, k.email, k.produto, k.plano, k.valido, b.nome, k.resultado
    from kiwify_eventos k left join barbearias b on b.id = k.barbearia_id
    order by k.recebido_em desc limit 100;
end $$;
grant execute on function public.admin_kiwify() to authenticated;


-- correção: eventos sem ação
-- Aplica um aviso da Kiwify à barbearia do comprador (dono com o mesmo e-mail)
create or replace function public.kiwify_aplicar(p_id bigint)
returns text language plpgsql security definer set search_path = public as $$
declare ev public.kiwify_eventos; b uuid; res text; validade timestamptz;
begin
  select * into ev from kiwify_eventos where id = p_id;
  if ev.id is null then return 'evento não encontrado'; end if;
  if not ev.valido then
    update kiwify_eventos set resultado = 'ignorado: assinatura do aviso inválida' where id = p_id;
    return 'ignorado';
  end if;
  if coalesce(ev.evento, '') not in ('order_approved', 'subscription_renewed', 'order_refunded', 'chargeback', 'subscription_canceled', 'subscription_late')
     and coalesce(ev.status, '') not in ('paid', 'refunded', 'chargedback') then
    update kiwify_eventos set resultado = 'sem ação para este evento' where id = p_id;
    return 'sem ação';
  end if;
  select m.barbearia_id into b from membros m join barbearias x on x.id = m.barbearia_id
    where m.papel = 'dono' and lower(m.email) = lower(ev.email)
    order by x.criado_em desc limit 1;
  if b is null then
    update kiwify_eventos set resultado = 'aguardando: comprador ainda não criou a barbearia' where id = p_id;
    return 'aguardando';
  end if;

  perform set_config('horah.sistema', 'on', true);   -- libera a trava de assinatura só nesta operação
  if ev.evento in ('order_approved', 'subscription_renewed') or ev.status = 'paid' then
    -- vale até a próxima cobrança + 3 dias de folga (ou 1 mês, se a Kiwify não informar)
    validade := coalesce(ev.proximo_pagamento, now() + interval '1 month') + interval '3 days';
    update barbearias set assinatura_ativa = true,
      plano = coalesce(ev.plano, plano),
      pago_ate = greatest(coalesce(pago_ate, now()), validade)
      where id = b;
    res := 'liberada até ' || to_char(validade at time zone 'America/Sao_Paulo', 'DD/MM/YYYY');
  elsif ev.evento in ('order_refunded', 'chargeback') or ev.status in ('refunded', 'chargedback') then
    update barbearias set assinatura_ativa = false, pago_ate = now() where id = b;
    res := 'pausada (reembolso ou chargeback)';
  elsif ev.evento = 'subscription_canceled' then
    res := 'cancelada: continua liberada até o fim do período já pago';
  elsif ev.evento = 'subscription_late' then
    res := 'atrasada: pausa sozinha quando vencer o período pago';
  else
    res := 'sem ação para este evento';
  end if;
  perform set_config('horah.sistema', 'off', true);
  update kiwify_eventos set barbearia_id = b, resultado = res where id = p_id;
  return res;
end $$;



-- =====================================================================
-- HoraH — atualização: barbearias nos EUA (país/moeda) e teste de 3 dias
-- Pode rodar mais de uma vez.
-- =====================================================================
alter table public.barbearias add column if not exists pais text not null default 'BR';
alter table public.barbearias drop constraint if exists barbearias_pais_check;
alter table public.barbearias add constraint barbearias_pais_check check (pais in ('BR', 'US'));
alter table public.barbearias alter column teste_ate set default (now() + interval '3 days');

-- Kiwify: reconhece também os produtos em inglês (Essential / Professional)
create or replace function public.kiwify_receber(p_payload jsonb, p_valido boolean)
returns text language plpgsql security definer set search_path = public as $$
declare o jsonb := coalesce(p_payload -> 'order', p_payload); novo bigint; nome text;
begin
  nome := coalesce(o #>> '{Product,product_name}', o ->> 'product_name', '');
  insert into kiwify_eventos (evento, status, email, produto, plano, pedido_id, assinatura_id, proximo_pagamento, valido, payload)
  values (
    o ->> 'webhook_event_type',
    o ->> 'order_status',
    lower(coalesce(o #>> '{Customer,email}', o ->> 'email')),
    nome,
    case when nome ~* 'profissional|professional|pro\M' then 'profissional' when nome ~* 'essencial|essential' then 'essencial' end,
    o ->> 'order_id',
    coalesce(o ->> 'subscription_id', o #>> '{Subscription,id}'),
    nullif(o #>> '{Subscription,next_payment}', '')::timestamptz,
    p_valido,
    p_payload
  ) returning id into novo;
  return public.kiwify_aplicar(novo);
exception when others then
  insert into kiwify_eventos (valido, resultado, payload) values (p_valido, 'erro ao ler: ' || sqlerrm, p_payload);
  return 'erro';
end $$;
revoke all on function public.kiwify_receber(jsonb, boolean) from public, anon, authenticated;
grant execute on function public.kiwify_receber(jsonb, boolean) to service_role;
-- =====================================================================
-- HoraH — administração: país na lista e "adicionar dias" livre
-- Pode rodar mais de uma vez.
-- =====================================================================
drop function if exists public.admin_listar();
create or replace function public.admin_listar()
returns table (id uuid, slug text, nome text, plano text, teste_ate timestamptz, assinatura_ativa boolean,
               pago_ate timestamptz, obs_admin text, criado_em timestamptz, dono_email text, dono_nome text,
               profissionais bigint, clientes bigint, agendamentos_30d bigint, liberada boolean, pais text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.eh_admin_horah() then raise exception 'Acesso restrito à administração da HoraH'; end if;
  return query
    select b.id, b.slug, b.nome, b.plano, b.teste_ate, b.assinatura_ativa, b.pago_ate, b.obs_admin, b.criado_em,
           d.email, d.nome,
           (select count(*) from membros m where m.barbearia_id = b.id and m.atende and m.ativo),
           (select count(*) from clientes c where c.barbearia_id = b.id),
           (select count(*) from agendamentos a where a.barbearia_id = b.id and a.criado_em > now() - interval '30 days'),
           public.barbearia_liberada(b), b.pais
    from barbearias b
    left join lateral (select m2.email, m2.nome from membros m2 where m2.barbearia_id = b.id and m2.papel = 'dono' order by m2.criado_em limit 1) d on true
    order by b.criado_em desc;
end $$;

create or replace function public.admin_definir(p_id uuid, p_acao text, p_plano text default null, p_obs text default null)
returns void language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not public.eh_admin_horah() then raise exception 'Acesso restrito à administração da HoraH'; end if;
  if p_acao in ('dias', 'teste_dias') then
    n := nullif(trim(coalesce(p_obs, '')), '')::int;
    if n is null or n = 0 or abs(n) > 3650 then raise exception 'Informe um número de dias entre -3650 e 3650'; end if;
  end if;
  if p_acao = 'mes' then
    update barbearias set assinatura_ativa = true,
      pago_ate = greatest(coalesce(pago_ate, now()), now()) + interval '1 month' where id = p_id;
  elsif p_acao = 'dias' then
    -- soma (ou tira) dias de acesso pago a partir do que ainda resta
    update barbearias set assinatura_ativa = true,
      pago_ate = greatest(coalesce(pago_ate, now()), now()) + make_interval(days => n) where id = p_id;
  elsif p_acao = 'teste_dias' then
    update barbearias set teste_ate = greatest(teste_ate, now()) + make_interval(days => n) where id = p_id;
  elsif p_acao = 'sem_prazo' then
    update barbearias set assinatura_ativa = true, pago_ate = null where id = p_id;
  elsif p_acao = 'teste7' then
    update barbearias set teste_ate = greatest(teste_ate, now()) + interval '7 days' where id = p_id;
  elsif p_acao = 'pausar' then
    update barbearias set assinatura_ativa = false, pago_ate = null, teste_ate = least(teste_ate, now()) where id = p_id;
  elsif p_acao = 'plano' then
    update barbearias set plano = p_plano where id = p_id;
  elsif p_acao = 'obs' then
    update barbearias set obs_admin = nullif(trim(p_obs), '') where id = p_id;
  else
    raise exception 'Ação desconhecida';
  end if;
end $$;
grant execute on function public.admin_listar(), public.admin_definir(uuid, text, text, text) to authenticated;
-- =====================================================================
-- HoraH — planos: Essencial até 4 profissionais, Profissional 5+;
-- funções exclusivas do Profissional (cartão fidelidade) e troca de plano
-- só pelo pagamento depois que a assinatura está ativa.
-- Pode rodar mais de uma vez.
-- =====================================================================

-- Profissional pago, ou qualquer plano durante o teste grátis (o teste mostra tudo)
create or replace function public.barbearia_pro(b public.barbearias)
returns boolean language sql stable as $$
  select b.plano = 'profissional' or (not coalesce(b.assinatura_ativa, false) and b.teste_ate > now());
$$;

-- Essencial: até 4 profissionais atendendo
create or replace function public.checar_limite_plano()
returns trigger language plpgsql security definer set search_path = public as $$
declare lim int; n int;
begin
  if new.atende and new.ativo then
    select case plano when 'profissional' then null else 4 end into lim from barbearias where id = new.barbearia_id;
    if lim is null then return new; end if;
    select count(*) into n from membros
      where barbearia_id = new.barbearia_id and atende and ativo and id <> new.id;
    if n >= lim then
      raise exception 'Seu plano permite até % profissionais. Mude para o plano Profissional para adicionar mais.', lim;
    end if;
  end if;
  return new;
end $$;

-- Depois de pagar, o plano só muda pelo pagamento (Kiwify) ou pela administração
create or replace function public.proteger_barbearia()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.eh_admin_horah() or current_setting('horah.sistema', true) = 'on' then return new; end if;
  if (new.permissoes is distinct from old.permissoes) and coalesce(public.meu_papel(old.id), '') <> 'dono' then
    raise exception 'Só o Dono pode alterar permissões';
  end if;
  if (new.plano is distinct from old.plano or new.slug is distinct from old.slug)
     and coalesce(public.meu_papel(old.id), '') <> 'dono' then
    raise exception 'Só o Dono pode alterar plano e link';
  end if;
  if new.plano is distinct from old.plano and coalesce(old.assinatura_ativa, false) then
    raise exception 'Para mudar de plano, faça o pagamento do novo plano.';
  end if;
  if new.teste_ate is distinct from old.teste_ate or new.assinatura_ativa is distinct from old.assinatura_ativa
     or new.pago_ate is distinct from old.pago_ate or new.obs_admin is distinct from old.obs_admin then
    raise exception 'Teste e assinatura são controlados pela HoraH';
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------
-- Cartão fidelidade: a cada N atendimentos concluídos, um prêmio
-- Regras em barbearias.regras: fid_ativo (bool), fid_meta (int, padrão 10), fid_premio (texto)
-- ---------------------------------------------------------------------
create table if not exists public.fidelidade_resgates (
  id            uuid primary key default gen_random_uuid(),
  barbearia_id  uuid not null references public.barbearias(id) on delete cascade,
  cliente_id    uuid not null references public.clientes(id) on delete cascade,
  criado_em     timestamptz not null default now(),
  criado_por    uuid default auth.uid()
);
create index if not exists fid_res_idx on public.fidelidade_resgates (barbearia_id, cliente_id, criado_em desc);
alter table public.fidelidade_resgates enable row level security;   -- sem políticas: acesso só pelas funções abaixo

-- atendimentos concluídos desde o último prêmio
create or replace function public.fid_cortes(p_barb uuid, p_cliente uuid)
returns int language sql stable security definer set search_path = public as $$
  select count(*)::int from agendamentos a
  where a.barbearia_id = p_barb and a.cliente_id = p_cliente and a.status = 'concluido'
    and a.inicio > coalesce((select max(r.criado_em) from fidelidade_resgates r where r.barbearia_id = p_barb and r.cliente_id = p_cliente), '-infinity'::timestamptz);
$$;
revoke all on function public.fid_cortes(uuid, uuid) from public, anon, authenticated;

-- para a equipe: contagem de todos os clientes
create or replace function public.fidelidade_painel(p_barb uuid)
returns table (cliente_id uuid, cortes int, resgates int)
language plpgsql stable security definer set search_path = public as $$
declare b public.barbearias;
begin
  select * into b from barbearias where id = p_barb;
  if b.id is null or not public.eh_membro(p_barb) or not public.barbearia_pro(b) then return; end if;
  return query
    select c.id, public.fid_cortes(p_barb, c.id),
           (select count(*)::int from fidelidade_resgates r where r.barbearia_id = p_barb and r.cliente_id = c.id)
    from clientes c where c.barbearia_id = p_barb;
end $$;

-- para a equipe: entregar o prêmio (zera o cartão)
create or replace function public.fidelidade_resgatar(p_barb uuid, p_cliente uuid)
returns void language plpgsql security definer set search_path = public as $$
declare b public.barbearias; meta int;
begin
  select * into b from barbearias where id = p_barb;
  if b.id is null or not public.eh_membro(p_barb) then raise exception 'Sem acesso'; end if;
  if not public.barbearia_pro(b) then raise exception 'O cartão fidelidade é do plano Profissional.'; end if;
  if not exists (select 1 from clientes where id = p_cliente and barbearia_id = p_barb) then raise exception 'Cliente não encontrado'; end if;
  meta := greatest(coalesce((b.regras ->> 'fid_meta')::int, 10), 1);
  if public.fid_cortes(p_barb, p_cliente) < meta then raise exception 'Este cliente ainda não completou o cartão.'; end if;
  insert into fidelidade_resgates (barbearia_id, cliente_id) values (p_barb, p_cliente);
end $$;

-- para o cliente logado: o próprio cartão
create or replace function public.fidelidade_minha(p_barb uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare b public.barbearias; c uuid;
begin
  select * into b from barbearias where id = p_barb;
  if b.id is null or not public.barbearia_pro(b) or not coalesce((b.regras ->> 'fid_ativo')::boolean, false) then return null; end if;
  select id into c from clientes where barbearia_id = p_barb and user_id = auth.uid();
  return jsonb_build_object('meta', greatest(coalesce((b.regras ->> 'fid_meta')::int, 10), 1),
                            'premio', coalesce(nullif(b.regras ->> 'fid_premio', ''), '1 corte grátis'),
                            'cortes', case when c is null then 0 else public.fid_cortes(p_barb, c) end);
end $$;

grant execute on function public.fidelidade_painel(uuid), public.fidelidade_resgatar(uuid, uuid), public.fidelidade_minha(uuid) to authenticated;

-- HoraH — teste grátis passa de 3 para 7 dias
-- 1) contas novas começam com 7 dias
alter table public.barbearias alter column teste_ate set default (now() + interval '7 days');
-- 2) quem está em teste agora (sem assinatura) também ganha os 7 dias, contados da criação da conta
update public.barbearias
   set teste_ate = criado_em + interval '7 days'
 where not coalesce(assinatura_ativa, false)
   and teste_ate > now()
   and teste_ate < criado_em + interval '7 days';


-- 3) pagamento único (EUA) feito durante o teste não perde os dias de teste que sobravam
create or replace function public.kiwify_aplicar(p_id bigint)
returns text language plpgsql security definer set search_path = public as $$
declare ev public.kiwify_eventos; b uuid; res text; validade timestamptz;
begin
  select * into ev from kiwify_eventos where id = p_id;
  if ev.id is null then return 'evento não encontrado'; end if;
  if not ev.valido then
    update kiwify_eventos set resultado = 'ignorado: assinatura do aviso inválida' where id = p_id;
    return 'ignorado';
  end if;
  if coalesce(ev.evento, '') not in ('order_approved', 'subscription_renewed', 'order_refunded', 'chargeback', 'subscription_canceled', 'subscription_late')
     and coalesce(ev.status, '') not in ('paid', 'refunded', 'chargedback') then
    update kiwify_eventos set resultado = 'sem ação para este evento' where id = p_id;
    return 'sem ação';
  end if;
  select m.barbearia_id into b from membros m join barbearias x on x.id = m.barbearia_id
    where m.papel = 'dono' and lower(m.email) = lower(ev.email)
    order by x.criado_em desc limit 1;
  if b is null then
    update kiwify_eventos set resultado = 'aguardando: comprador ainda não criou a barbearia' where id = p_id;
    return 'aguardando';
  end if;

  perform set_config('horah.sistema', 'on', true);   -- libera a trava de assinatura só nesta operação
  if ev.evento in ('order_approved', 'subscription_renewed') or ev.status = 'paid' then
    -- o mesmo pedido não libera duas vezes (a Kiwify pode reenviar o aviso)
    if ev.pedido_id is not null and exists (select 1 from kiwify_eventos k where k.pedido_id = ev.pedido_id and k.id <> ev.id and k.resultado like 'liberada%') then
      update kiwify_eventos set resultado = 'ignorado: pedido já aplicado' where id = p_id;
      return 'ignorado';
    end if;
    if ev.proximo_pagamento is not null then
      -- assinatura: vale até a próxima cobrança + 3 dias de folga
      validade := ev.proximo_pagamento + interval '3 days';
    else
      -- pagamento único (1 mês): soma 1 mês ao que ainda resta, para quem renova antes de vencer
      -- pagamento único: soma 1 mês ao que ainda resta (do plano pago ou do teste grátis)
      select greatest(coalesce(x.pago_ate, now()), coalesce(x.teste_ate, now()), now()) + interval '1 month' into validade from barbearias x where x.id = b;
    end if;
    update barbearias set assinatura_ativa = true,
      plano = coalesce(ev.plano, plano),
      pago_ate = greatest(coalesce(pago_ate, now()), validade)
      where id = b;
    res := 'liberada até ' || to_char(validade at time zone 'America/Sao_Paulo', 'DD/MM/YYYY');
  elsif ev.evento in ('order_refunded', 'chargeback') or ev.status in ('refunded', 'chargedback') then
    update barbearias set assinatura_ativa = false, pago_ate = now() where id = b;
    res := 'pausada (reembolso ou chargeback)';
  elsif ev.evento = 'subscription_canceled' then
    res := 'cancelada: continua liberada até o fim do período já pago';
  elsif ev.evento = 'subscription_late' then
    res := 'atrasada: pausa sozinha quando vencer o período pago';
  else
    res := 'sem ação para este evento';
  end if;
  perform set_config('horah.sistema', 'off', true);
  update kiwify_eventos set barbearia_id = b, resultado = res where id = p_id;
  return res;
end $$;

-- =====================================================================
-- HoraH — plano único "Completo": tudo liberado, até 10 profissionais
-- (+ R$ 5 / US$ 5 por profissional adicional, liberado pela HoraH no painel admin)
-- Produtos novos: HoraH Completo Mensal / 3 meses (BR, assinatura) e
--                 HoraH Complete 1 month / 3 months (EUA, pagamento único)
-- Pode rodar mais de uma vez.
-- =====================================================================
alter table public.barbearias add column if not exists extras int not null default 0;
alter table public.barbearias alter column plano set default 'profissional';
update public.barbearias set plano = 'profissional' where plano is distinct from 'profissional';

-- tudo liberado para todos
create or replace function public.barbearia_pro(b public.barbearias)
returns boolean language sql stable as $$ select true $$;

-- limite: 10 profissionais que atendem + os adicionais liberados
create or replace function public.checar_limite_plano()
returns trigger language plpgsql security definer set search_path = public as $$
declare lim int; n int;
begin
  if new.atende and new.ativo then
    select 10 + coalesce(extras, 0) into lim from barbearias where id = new.barbearia_id;
    select count(*) into n from membros
      where barbearia_id = new.barbearia_id and atende and ativo and id <> new.id;
    if n >= lim then
      raise exception 'Seu plano inclui até % profissionais. Cada profissional adicional custa R$ 5 por mês (US$ 5 nos EUA). Fale com a HoraH para liberar: agendahorah@gmail.com', lim;
    end if;
  end if;
  return new;
end $$;

-- extras só a HoraH altera
create or replace function public.proteger_barbearia()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.eh_admin_horah() or current_setting('horah.sistema', true) = 'on' then return new; end if;
  if (new.permissoes is distinct from old.permissoes) and coalesce(public.meu_papel(old.id), '') <> 'dono' then
    raise exception 'Só o Dono pode alterar permissões';
  end if;
  if new.slug is distinct from old.slug and coalesce(public.meu_papel(old.id), '') <> 'dono' then
    raise exception 'Só o Dono pode alterar o link';
  end if;
  if new.teste_ate is distinct from old.teste_ate or new.assinatura_ativa is distinct from old.assinatura_ativa
     or new.pago_ate is distinct from old.pago_ate or new.obs_admin is distinct from old.obs_admin
     or new.extras is distinct from old.extras or new.plano is distinct from old.plano then
    raise exception 'Plano e assinatura são controlados pela HoraH';
  end if;
  return new;
end $$;

-- admin: lista com os adicionais
drop function if exists public.admin_listar();
create or replace function public.admin_listar()
returns table (id uuid, slug text, nome text, plano text, teste_ate timestamptz, assinatura_ativa boolean,
               pago_ate timestamptz, obs_admin text, criado_em timestamptz, dono_email text, dono_nome text,
               profissionais bigint, clientes bigint, agendamentos_30d bigint, liberada boolean, pais text, extras int)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.eh_admin_horah() then raise exception 'Acesso restrito à administração da HoraH'; end if;
  return query
    select b.id, b.slug, b.nome, b.plano, b.teste_ate, b.assinatura_ativa, b.pago_ate, b.obs_admin, b.criado_em,
           d.email, d.nome,
           (select count(*) from membros m where m.barbearia_id = b.id and m.atende and m.ativo),
           (select count(*) from clientes c where c.barbearia_id = b.id),
           (select count(*) from agendamentos a where a.barbearia_id = b.id and a.criado_em > now() - interval '30 days'),
           public.barbearia_liberada(b), b.pais, b.extras
    from barbearias b
    left join lateral (select m2.email, m2.nome from membros m2 where m2.barbearia_id = b.id and m2.papel = 'dono' order by m2.criado_em limit 1) d on true
    order by b.criado_em desc;
end $$;

create or replace function public.admin_definir(p_id uuid, p_acao text, p_plano text default null, p_obs text default null)
returns void language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not public.eh_admin_horah() then raise exception 'Acesso restrito à administração da HoraH'; end if;
  if p_acao in ('dias', 'teste_dias') then
    n := nullif(trim(coalesce(p_obs, '')), '')::int;
    if n is null or n = 0 or abs(n) > 3650 then raise exception 'Informe um número de dias entre -3650 e 3650'; end if;
  end if;
  if p_acao = 'extras' then
    n := nullif(trim(coalesce(p_obs, '')), '')::int;
    if n is null or n < 0 or n > 500 then raise exception 'Informe quantos profissionais adicionais (0 a 500)'; end if;
    update barbearias set extras = n where id = p_id;
  elsif p_acao = 'mes' then
    update barbearias set assinatura_ativa = true,
      pago_ate = greatest(coalesce(pago_ate, now()), now()) + interval '1 month' where id = p_id;
  elsif p_acao = 'dias' then
    update barbearias set assinatura_ativa = true,
      pago_ate = greatest(coalesce(pago_ate, now()), now()) + make_interval(days => n) where id = p_id;
  elsif p_acao = 'teste_dias' then
    update barbearias set teste_ate = greatest(teste_ate, now()) + make_interval(days => n) where id = p_id;
  elsif p_acao = 'sem_prazo' then
    update barbearias set assinatura_ativa = true, pago_ate = null where id = p_id;
  elsif p_acao = 'teste7' then
    update barbearias set teste_ate = greatest(teste_ate, now()) + interval '7 days' where id = p_id;
  elsif p_acao = 'pausar' then
    update barbearias set assinatura_ativa = false, pago_ate = null, teste_ate = least(teste_ate, now()) where id = p_id;
  elsif p_acao = 'plano' then
    update barbearias set plano = p_plano where id = p_id;
  elsif p_acao = 'obs' then
    update barbearias set obs_admin = nullif(trim(p_obs), '') where id = p_id;
  else
    raise exception 'Ação desconhecida';
  end if;
end $$;
grant execute on function public.admin_listar(), public.admin_definir(uuid, text, text, text) to authenticated;

-- Kiwify: qualquer produto HoraH libera tudo; pagamento único de 3 meses soma 3 meses
create or replace function public.kiwify_receber(p_payload jsonb, p_valido boolean)
returns text language plpgsql security definer set search_path = public as $$
declare o jsonb := coalesce(p_payload -> 'order', p_payload); novo bigint; nome text;
begin
  nome := coalesce(o #>> '{Product,product_name}', o ->> 'product_name', '');
  insert into kiwify_eventos (evento, status, email, produto, plano, pedido_id, assinatura_id, proximo_pagamento, valido, payload)
  values (
    o ->> 'webhook_event_type',
    o ->> 'order_status',
    lower(coalesce(o #>> '{Customer,email}', o ->> 'email')),
    nome,
    'profissional',
    o ->> 'order_id',
    coalesce(o ->> 'subscription_id', o #>> '{Subscription,id}'),
    nullif(o #>> '{Subscription,next_payment}', '')::timestamptz,
    p_valido,
    p_payload
  ) returning id into novo;
  return public.kiwify_aplicar(novo);
exception when others then
  insert into kiwify_eventos (valido, resultado, payload) values (p_valido, 'erro ao ler: ' || sqlerrm, p_payload);
  return 'erro';
end $$;
revoke all on function public.kiwify_receber(jsonb, boolean) from public, anon, authenticated;
grant execute on function public.kiwify_receber(jsonb, boolean) to service_role;

create or replace function public.kiwify_aplicar(p_id bigint)
returns text language plpgsql security definer set search_path = public as $$
declare ev public.kiwify_eventos; b uuid; res text; validade timestamptz;
begin
  select * into ev from kiwify_eventos where id = p_id;
  if ev.id is null then return 'evento não encontrado'; end if;
  if not ev.valido then
    update kiwify_eventos set resultado = 'ignorado: assinatura do aviso inválida' where id = p_id;
    return 'ignorado';
  end if;
  if coalesce(ev.evento, '') not in ('order_approved', 'subscription_renewed', 'order_refunded', 'chargeback', 'subscription_canceled', 'subscription_late')
     and coalesce(ev.status, '') not in ('paid', 'refunded', 'chargedback') then
    update kiwify_eventos set resultado = 'sem ação para este evento' where id = p_id;
    return 'sem ação';
  end if;
  select m.barbearia_id into b from membros m join barbearias x on x.id = m.barbearia_id
    where m.papel = 'dono' and lower(m.email) = lower(ev.email)
    order by x.criado_em desc limit 1;
  if b is null then
    update kiwify_eventos set resultado = 'aguardando: comprador ainda não criou a barbearia' where id = p_id;
    return 'aguardando';
  end if;

  perform set_config('horah.sistema', 'on', true);   -- libera a trava de assinatura só nesta operação
  if ev.evento in ('order_approved', 'subscription_renewed') or ev.status = 'paid' then
    -- o mesmo pedido não libera duas vezes (a Kiwify pode reenviar o aviso)
    if ev.pedido_id is not null and exists (select 1 from kiwify_eventos k where k.pedido_id = ev.pedido_id and k.id <> ev.id and k.resultado like 'liberada%') then
      update kiwify_eventos set resultado = 'ignorado: pedido já aplicado' where id = p_id;
      return 'ignorado';
    end if;
    if ev.proximo_pagamento is not null then
      -- assinatura: vale até a próxima cobrança + 3 dias de folga
      validade := ev.proximo_pagamento + interval '3 days';
    else
      -- pagamento único (1 mês): soma 1 mês ao que ainda resta, para quem renova antes de vencer
      -- pagamento único: soma 1 mês ao que ainda resta (do plano pago ou do teste grátis)
      select greatest(coalesce(x.pago_ate, now()), coalesce(x.teste_ate, now()), now())
        + make_interval(months => case when coalesce(ev.produto, '') ~* '3 (meses|months)|trimestr|quarter' then 3 else 1 end)
        into validade from barbearias x where x.id = b;
    end if;
    update barbearias set assinatura_ativa = true,
      plano = 'profissional',
      pago_ate = greatest(coalesce(pago_ate, now()), validade)
      where id = b;
    res := 'liberada até ' || to_char(validade at time zone 'America/Sao_Paulo', 'DD/MM/YYYY');
  elsif ev.evento in ('order_refunded', 'chargeback') or ev.status in ('refunded', 'chargedback') then
    update barbearias set assinatura_ativa = false, pago_ate = now() where id = b;
    res := 'pausada (reembolso ou chargeback)';
  elsif ev.evento = 'subscription_canceled' then
    res := 'cancelada: continua liberada até o fim do período já pago';
  elsif ev.evento = 'subscription_late' then
    res := 'atrasada: pausa sozinha quando vencer o período pago';
  else
    res := 'sem ação para este evento';
  end if;
  perform set_config('horah.sistema', 'off', true);
  update kiwify_eventos set barbearia_id = b, resultado = res where id = p_id;
  return res;
end $$;

-- HoraH — atualização: forma de pagamento "Anotar (pagar depois)"
-- O atendimento fica concluído com forma 'anotar' e pago_em vazio até o cliente pagar.
alter table public.agendamentos drop constraint if exists agendamentos_forma_check;
alter table public.agendamentos add constraint agendamentos_forma_check
  check (forma_pagamento is null or forma_pagamento in ('pix', 'dinheiro', 'credito', 'debito', 'outro', 'anotar'));
create index if not exists agendamentos_anotados_idx on public.agendamentos (barbearia_id) where forma_pagamento = 'anotar';

-- HoraH — atualização: marcar contas de teste internas (ficam fora dos totais do admin)
alter table public.barbearias add column if not exists interna boolean not null default false;

create or replace function public.proteger_barbearia()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.eh_admin_horah() or current_setting('horah.sistema', true) = 'on' then return new; end if;
  if (new.permissoes is distinct from old.permissoes) and coalesce(public.meu_papel(old.id), '') <> 'dono' then
    raise exception 'Só o Dono pode alterar permissões';
  end if;
  if new.slug is distinct from old.slug and coalesce(public.meu_papel(old.id), '') <> 'dono' then
    raise exception 'Só o Dono pode alterar o link';
  end if;
  if new.teste_ate is distinct from old.teste_ate or new.assinatura_ativa is distinct from old.assinatura_ativa
     or new.pago_ate is distinct from old.pago_ate or new.obs_admin is distinct from old.obs_admin
     or new.extras is distinct from old.extras or new.plano is distinct from old.plano
     or new.interna is distinct from old.interna then
    raise exception 'Plano e assinatura são controlados pela HoraH';
  end if;
  return new;
end $$;

drop function if exists public.admin_listar();
create or replace function public.admin_listar()
returns table (id uuid, slug text, nome text, plano text, teste_ate timestamptz, assinatura_ativa boolean,
               pago_ate timestamptz, obs_admin text, criado_em timestamptz, dono_email text, dono_nome text,
               profissionais bigint, clientes bigint, agendamentos_30d bigint, liberada boolean, pais text, extras int, interna boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.eh_admin_horah() then raise exception 'Acesso restrito à administração da HoraH'; end if;
  return query
    select b.id, b.slug, b.nome, b.plano, b.teste_ate, b.assinatura_ativa, b.pago_ate, b.obs_admin, b.criado_em,
           d.email, d.nome,
           (select count(*) from membros m where m.barbearia_id = b.id and m.atende and m.ativo),
           (select count(*) from clientes c where c.barbearia_id = b.id),
           (select count(*) from agendamentos a where a.barbearia_id = b.id and a.criado_em > now() - interval '30 days'),
           public.barbearia_liberada(b), b.pais, b.extras, b.interna
    from barbearias b
    left join lateral (select m2.email, m2.nome from membros m2 where m2.barbearia_id = b.id and m2.papel = 'dono' order by m2.criado_em limit 1) d on true
    order by b.criado_em desc;
end $$;

create or replace function public.admin_definir(p_id uuid, p_acao text, p_plano text default null, p_obs text default null)
returns void language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not public.eh_admin_horah() then raise exception 'Acesso restrito à administração da HoraH'; end if;
  if p_acao in ('dias', 'teste_dias') then
    n := nullif(trim(coalesce(p_obs, '')), '')::int;
    if n is null or n = 0 or abs(n) > 3650 then raise exception 'Informe um número de dias entre -3650 e 3650'; end if;
  end if;
  if p_acao = 'extras' then
    n := nullif(trim(coalesce(p_obs, '')), '')::int;
    if n is null or n < 0 or n > 500 then raise exception 'Informe quantos profissionais adicionais (0 a 500)'; end if;
    update barbearias set extras = n where id = p_id;
  elsif p_acao = 'mes' then
    update barbearias set assinatura_ativa = true,
      pago_ate = greatest(coalesce(pago_ate, now()), now()) + interval '1 month' where id = p_id;
  elsif p_acao = 'dias' then
    update barbearias set assinatura_ativa = true,
      pago_ate = greatest(coalesce(pago_ate, now()), now()) + make_interval(days => n) where id = p_id;
  elsif p_acao = 'teste_dias' then
    update barbearias set teste_ate = greatest(teste_ate, now()) + make_interval(days => n) where id = p_id;
  elsif p_acao = 'sem_prazo' then
    update barbearias set assinatura_ativa = true, pago_ate = null where id = p_id;
  elsif p_acao = 'teste7' then
    update barbearias set teste_ate = greatest(teste_ate, now()) + interval '7 days' where id = p_id;
  elsif p_acao = 'pausar' then
    update barbearias set assinatura_ativa = false, pago_ate = null, teste_ate = least(teste_ate, now()) where id = p_id;
  elsif p_acao = 'plano' then
    update barbearias set plano = p_plano where id = p_id;
  elsif p_acao = 'interna' then
    update barbearias set interna = (p_obs = 'true') where id = p_id;
  elsif p_acao = 'obs' then
    update barbearias set obs_admin = nullif(trim(p_obs), '') where id = p_id;
  else
    raise exception 'Ação desconhecida';
  end if;
end $$;
grant execute on function public.admin_listar(), public.admin_definir(uuid, text, text, text) to authenticated;

-- contas de teste do Juliano
update public.barbearias set interna = true where slug in ('teste', 'teste2', 'teste3', 'barbearia-teste');

-- HoraH — atualização: 1 barbearia por e-mail (Dono)
create or replace function public.criar_barbearia(p_nome text, p_slug text, p_plano text default 'essencial')
returns uuid language plpgsql security definer set search_path = public as $$
declare b uuid; u record;
begin
  if auth.uid() is null then raise exception 'Faça login primeiro'; end if;
  select id, email, coalesce(raw_user_meta_data->>'full_name', raw_user_meta_data->>'name', email) as nome
    into u from auth.users where id = auth.uid();
  -- cada conta (e-mail) pode ser Dono de uma única barbearia
  if exists (select 1 from membros m where m.papel = 'dono' and (m.user_id = auth.uid() or lower(m.email) = lower(u.email))) then
    raise exception 'Esta conta já tem uma barbearia cadastrada. Cada e-mail pode ter só 1 barbearia. Se precisar de outra unidade, fale com a HoraH: agendahorah@gmail.com';
  end if;
  insert into barbearias (nome, slug, plano) values (p_nome, lower(p_slug), p_plano) returning id into b;
  insert into membros (barbearia_id, user_id, email, nome, papel, atende)
    values (b, auth.uid(), lower(u.email), u.nome, 'dono', true);
  insert into servicos (barbearia_id, nome, duracao_min, preco, icone, ordem) values
    (b, 'Corte', 45, 0, 'tesoura', 1),
    (b, 'Barba', 30, 0, 'navalha', 2),
    (b, 'Corte + Barba', 75, 0, 'tesoura', 3);
  return b;
end $$;

-- HoraH — atualização: link curto (agendahorah.shop/nome) — nomes reservados não podem ser link de barbearia
alter table public.barbearias drop constraint if exists barbearias_slug_reservado;
alter table public.barbearias add constraint barbearias_slug_reservado check (slug not in
  ('ajuda', 'termos', 'politica', 'index', 'img', 'supabase', 'favicon', 'manifest', 'admin', 'painel', 'entrar', 'criar', 'planos', 'app', 'api', 'www', 'login', 'b', 'horah', 'icon', 'ver'));

-- HoraH — atualização: função personalizada da pessoa (ex.: Esteticista), com as permissões de um dos papéis
alter table public.membros add column if not exists funcao text;
alter table public.membros drop constraint if exists membros_funcao_check;
alter table public.membros add constraint membros_funcao_check check (funcao is null or length(trim(funcao)) between 2 and 40);

-- HoraH — atualização: endereço da barbearia em campos separados (base para o diretório por cidade)
alter table public.barbearias add column if not exists cep text;
alter table public.barbearias add column if not exists logradouro text;
alter table public.barbearias add column if not exists numero text;
alter table public.barbearias add column if not exists complemento text;
alter table public.barbearias add column if not exists bairro text;
alter table public.barbearias add column if not exists cidade text;
alter table public.barbearias add column if not exists uf text;
alter table public.barbearias drop constraint if exists barbearias_uf_check;
alter table public.barbearias add constraint barbearias_uf_check check (uf is null or uf ~ '^[A-Z]{2}$');
alter table public.barbearias drop constraint if exists barbearias_endereco_tam;
alter table public.barbearias add constraint barbearias_endereco_tam check (
  coalesce(length(cep), 0) <= 10 and coalesce(length(logradouro), 0) <= 120 and coalesce(length(numero), 0) <= 10
  and coalesce(length(complemento), 0) <= 60 and coalesce(length(bairro), 0) <= 60 and coalesce(length(cidade), 0) <= 60);
create index if not exists barbearias_cidade_idx on public.barbearias (pais, uf, lower(cidade));

-- HoraH — atualização: "Barbearias na minha cidade" (diretório público, só para quem escolhe aparecer)
alter table public.barbearias add column if not exists no_diretorio boolean not null default false;

alter table public.barbearias drop constraint if exists barbearias_slug_reservado;
alter table public.barbearias add constraint barbearias_slug_reservado check (slug not in
  ('ajuda', 'termos', 'politica', 'index', 'img', 'supabase', 'favicon', 'manifest', 'admin', 'painel', 'entrar', 'criar', 'planos', 'app', 'api', 'www', 'login', 'b', 'horah', 'icon', 'ver', 'perto', 'cidade', 'buscar'));

-- cidades que têm barbearias visíveis
create or replace function public.diretorio_cidades(p_pais text)
returns table (uf text, cidade text, total bigint)
language sql stable security definer set search_path = public as $$
  select b.uf, min(b.cidade), count(*)
  from barbearias b
  where b.no_diretorio and not b.interna and b.pais = p_pais
    and b.cidade is not null and b.uf is not null and public.barbearia_liberada(b)
  group by b.uf, lower(trim(b.cidade))
  order by b.uf, min(b.cidade);
$$;

-- barbearias visíveis de uma cidade
create or replace function public.diretorio_barbearias(p_pais text, p_uf text, p_cidade text)
returns table (slug text, nome text, endereco text, bairro text, cena text, capa_url text, logo_url text, cor text)
language sql stable security definer set search_path = public as $$
  select b.slug, b.nome, b.endereco, b.bairro, b.cena, b.capa_url, b.logo_url, b.cor
  from barbearias b
  where b.no_diretorio and not b.interna and b.pais = p_pais and b.uf = p_uf
    and lower(trim(b.cidade)) = lower(trim(p_cidade)) and public.barbearia_liberada(b)
  order by b.nome
  limit 200;
$$;
grant execute on function public.diretorio_cidades(text), public.diretorio_barbearias(text, text, text) to anon, authenticated;
