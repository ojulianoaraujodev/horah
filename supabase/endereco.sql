-- HoraH — atualização: endereço da barbearia em campos separados (base para o diretório por cidade)
alter table public.barbearias add column if not exists cep text;
alter table public.barbearias add column if not exists logradouro text;
alter table public.barbearias add column if not exists numero text;
alter table public.barbearias add column if not exists complemento text;
alter table public.barbearias add column if not exists bairro text;
alter table public.barbearias add column if not exists cidade text;
alter table public.barbearias add column if not exists uf text;
alter table public.barbearias drop constraint if exists barbearias_uf_check;
alter table public.barbearias add constraint barbearias_uf_check check (uf is null or uf ~ '^[A-Z]{2}$');
alter table public.barbearias drop constraint if exists barbearias_endereco_tam;
alter table public.barbearias add constraint barbearias_endereco_tam check (
  coalesce(length(cep), 0) <= 10 and coalesce(length(logradouro), 0) <= 120 and coalesce(length(numero), 0) <= 10
  and coalesce(length(complemento), 0) <= 60 and coalesce(length(bairro), 0) <= 60 and coalesce(length(cidade), 0) <= 60);
create index if not exists barbearias_cidade_idx on public.barbearias (pais, uf, lower(cidade));
