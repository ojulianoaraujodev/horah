-- HoraH — teste grátis passa a ser de 3 dias (só para barbearias novas)
alter table public.barbearias alter column teste_ate set default (now() + interval '3 days');
