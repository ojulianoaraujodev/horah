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
