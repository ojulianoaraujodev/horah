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
