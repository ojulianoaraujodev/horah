-- HoraH — atualização: função personalizada da pessoa (ex.: Esteticista), com as permissões de um dos papéis
alter table public.membros add column if not exists funcao text;
alter table public.membros drop constraint if exists membros_funcao_check;
alter table public.membros add constraint membros_funcao_check check (funcao is null or length(trim(funcao)) between 2 and 40);
