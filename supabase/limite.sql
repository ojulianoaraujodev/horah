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

