-- Citto Auto — precio y color de marca (decisiones de Oscar, 2-dic-2026)
--   * Plan Plus: $449 MXN/mes o $4,490 MXN/año (2 meses gratis). Antes $299 / $2,990.
--   * Precio fundador sin cambios de regla: los primeros 10 talleres conservan para siempre el precio
--     con el que se suscriben (ahora $449). Las suscripciones ya creadas en Mercado Pago no cambian de monto.
--   * Los talleres nuevos empiezan con el rojo de Citto Auto (#8A1C24). Los talleres existentes conservan su color.
-- Solo se aplica en la base de talleres (proyecto `myrac-appointments`). Citto Dental no cambia.

update planes set precio_mensual = 449, moneda = 'MXN' where id = 'basico';
update planes set precio_mensual = 4490, moneda = 'MXN' where id = 'plus_anual';

alter table talleres alter column color_marca set default '#8A1C24';
