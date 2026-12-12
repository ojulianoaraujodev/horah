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
