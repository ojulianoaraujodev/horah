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
