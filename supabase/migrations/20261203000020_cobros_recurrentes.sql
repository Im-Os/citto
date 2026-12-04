-- Citto — Cobros recurrentes conforme a la LFPC, art. 76 Bis fr. VIII y IX (reforma DOF 12-dic-2025).
-- Aplica a todas las bases (talleres y dental).
--   proximo_cobro        fecha del siguiente cobro automático según Mercado Pago (next_payment_date).
--   aviso_cobro_para     fecha de cobro que ya se avisó (para avisar una sola vez, ≥ 5 días naturales antes).
--   consentimiento_cobro cuándo el dueño autorizó de forma expresa los cobros recurrentes en la app.
--   terminos_version     versión de los términos y condiciones vigente al autorizar.
alter table suscripciones add column if not exists proximo_cobro timestamptz;
alter table suscripciones add column if not exists aviso_cobro_para timestamptz;
alter table suscripciones add column if not exists consentimiento_cobro timestamptz;
alter table suscripciones add column if not exists terminos_version text;
