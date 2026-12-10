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
