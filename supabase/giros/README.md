# Citto — Bases de datos por giro

Un solo código (este repositorio), **una base de datos de Supabase por giro**.

| Giro | Proyecto de Supabase | Qué se aplica, en orden | Vercel |
|---|---|---|---|
| Auto (Citto Auto, piloto MYRAC) | `myrac-appointments` | `supabase/migrations/*` → `supabase/seed.sql` → `supabase/giros/auto/*.sql` | `NEXT_PUBLIC_GIRO` vacío o `auto` |
| Dental | `citto-dental` | `supabase/migrations/*` → `supabase/giros/dental/*.sql` (migraciones) → `supabase/giros/dental/seed.sql` | `NEXT_PUBLIC_GIRO=dental` |

## Reglas
- **El núcleo** (`supabase/migrations`) se aplica a TODAS las bases. Un cambio del núcleo es una migración nueva ahí y se aplica en cada base.
- **Lo propio de un giro** vive en `supabase/giros/<giro>/` y solo se aplica en la base de ese giro.
- Los nombres internos del núcleo no cambian: en la base dental `talleres` = consultorios, `clientes` = pacientes, `bahias_total` = sillones. La app traduce lo que ve la gente con `src/giros`.
- La base dental guarda datos de salud (datos sensibles, LFPDPPP): la reserva exige el consentimiento expreso del paciente (`clientes.consentimiento_salud`).

## Crear la base dental desde cero
1. Supabase → nuevo proyecto `citto-dental` (organización OsCore / MYRAC OS, región `us-east-1`).
2. SQL Editor: ejecutar en orden cada archivo de `supabase/migrations/`, luego `giros/dental/20261202000001_modulo_dental.sql` y al final `giros/dental/seed.sql`.
3. Auth: desactivar "Confirm email"; Site URL y Redirect URLs = dominio de Vercel de Citto Dental.
4. Vercel → proyecto `citto-dental` conectado a este repositorio con:
   - `NEXT_PUBLIC_GIRO=dental`
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (de `citto-dental`)
   - `SUPABASE_SECRET_KEY`, `MERCADOPAGO_ACCESS_TOKEN`, `VAPID_PRIVATE_KEY` (server)
5. Probar `/demo-dental` (clínica de ejemplo).

Precios (todas las versiones): Plus $449/mes o $4,490/año — Auto `giros/auto/20261202000018…`, Dental `giros/dental/20261202000002_precio_449.sql`. El cobro sale de la tabla `planes` de cada base; los textos públicos, de `src/giros` (`precios`).

Prueba gratis (todas las versiones): 15 días — `migrations/20261203000019_prueba_15_dias.sql` (aplicar en cada base) y `DIAS_PRUEBA` en `src/giros`.

Nota: la migración 0014 (categoría "Diagnóstico" de talleres) se aplicó directo en la base de talleres y no está en el repositorio; no afecta a dental.
