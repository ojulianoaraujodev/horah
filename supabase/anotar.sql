-- HoraH — atualização: forma de pagamento "Anotar (pagar depois)"
-- O atendimento fica concluído com forma 'anotar' e pago_em vazio até o cliente pagar.
alter table public.agendamentos drop constraint if exists agendamentos_forma_check;
alter table public.agendamentos add constraint agendamentos_forma_check
  check (forma_pagamento is null or forma_pagamento in ('pix', 'dinheiro', 'credito', 'debito', 'outro', 'anotar'));
create index if not exists agendamentos_anotados_idx on public.agendamentos (barbearia_id) where forma_pagamento = 'anotar';
