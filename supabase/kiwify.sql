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
