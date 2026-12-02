-- CITTO DENTAL — Precio general de Citto (2-dic-2026, decisión de Oscar)
-- Plus $449/mes o $4,490/año en todas las versiones de Citto (antes $299 / $2,990).
-- El precio fundador no cambia de regla: los primeros 10 consultorios congelan el precio con el que se suscriben.
-- Aplicar en la base citto-dental al publicar la página de inicio con el precio nuevo (PR de Citto Auto / precios).

update planes set precio_mensual = 449 where id = 'basico';
update planes set precio_mensual = 4490 where id = 'plus_anual';
