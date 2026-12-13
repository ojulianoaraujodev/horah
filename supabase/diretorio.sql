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
