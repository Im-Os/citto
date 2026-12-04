# Sitio de marca de Citto

Página general de Citto (marca de OsCore) que presenta la plataforma y enlaza a cada giro.

- HTML y CSS estáticos, sin compilación ni base de datos.
- Vercel: proyecto `citto`, **Root Directory = `web`**, Framework Preset = *Other*.
- Identidad: maestra de Citto (marfil, tinta y bronce; símbolo D, el calendario; Plus Jakarta Sans).
- Precio general (todas las versiones): Plus $449/mes o $4,490/año. Términos y condiciones únicos para todo Citto en `/terminos/` (las apps redirigen ahí; versión en `TERMINOS` de `src/lib/legal.ts`).
- Contacto de OsCore para nuevos giros: WhatsApp y teléfono 443 379 7305, correo contacto@oscore.com.mx.
- Enlaces a giros: Dental → citto-dental.vercel.app · Auto → myrac-appointments.vercel.app (cambiará a citto-auto en la fase 3).

## Publicación
- Proyecto de Vercel: `citto-oscore` (equipo MYRAC OS), Root Directory `web`, Framework Other. Se publica solo con cada merge a `main`.
- Dirección: **https://citto.oscore.com.mx** (CNAME `citto` en Cloudflare, sin proxy, hacia Vercel). La dirección https://citto-oscore.vercel.app sigue funcionando.

## Manuales de uso
- `/manuales/` (directorio), `/manuales/dental/` y `/manuales/auto/`; estilos y script comunes en `manuales/manual.css` y `manuales/manual.js`.
- Cada app enlaza a su manual con `MANUAL_URL` (`src/lib/legal.ts`). Al cambiar la app, actualizar el manual y su fecha.
- Sustituyen a los manuales viejos de `im-os.github.io/manuales/` (el de talleres decía MYRAC Appointments y $299; el de Dental no existía).
