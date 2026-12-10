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
