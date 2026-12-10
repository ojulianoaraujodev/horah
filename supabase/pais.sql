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

-- Kiwify: pagamento único de 1 mês (EUA) soma ao tempo que resta; pedido repetido é ignorado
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
      select greatest(coalesce(x.pago_ate, now()), now()) + interval '1 month' into validade from barbearias x where x.id = b;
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

-- Recebe o aviso (chamada só pela Edge Function, com a chave de serviço)
