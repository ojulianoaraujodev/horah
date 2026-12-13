-- HoraH — atualização: link curto (agendahorah.shop/nome) — nomes reservados não podem ser link de barbearia
alter table public.barbearias drop constraint if exists barbearias_slug_reservado;
alter table public.barbearias add constraint barbearias_slug_reservado check (slug not in
  ('ajuda', 'termos', 'politica', 'index', 'img', 'supabase', 'favicon', 'manifest', 'admin', 'painel', 'entrar', 'criar', 'planos', 'app', 'api', 'www', 'login', 'b', 'horah', 'icon', 'ver'));
