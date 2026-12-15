# Los Risas

<details>
<summary>Acceso a la aplicación publicada</summary>

**Abrir Los Risas:** https://los-risas-familia-2xzf.onrender.com

**Instalar en Android:** abre el enlace en Google Chrome, pulsa ⋮ y elige «Instalar aplicación» o «Añadir a pantalla de inicio» si aparece la opción. La instalación se ofrece desde la web publicada; no es un APK ni un archivo descargable dentro del repositorio.

</details>

Red social privada para una familia. Aplicación web progresiva (PWA) en español, con frontend responsive, backend Node.js/Express, PostgreSQL, Socket.IO y señalización WebRTC.

## Funciones incluidas

- Acceso privado: primera cuenta Fundador, inicio de sesión y altas mediante invitación.
- Roles: Fundador, Administrador, Familiar e Infantil.
- Chats individuales y grupales con mensajes de texto, edición/borrado propios y adjuntos.
- Momentos familiares de 24 horas con texto, fotografía, vídeo o audio.
- Álbum de recuerdos con título, descripción, categoría, fecha y adjuntos.
- LOLA: búsqueda local de recuerdos y resumen básico de conversaciones; no utiliza un modelo de IA en esta versión.
- Familia, invitaciones, ajustes básicos y panel de administración.
- Llamadas individuales de voz/vídeo mediante WebRTC; requieren pruebas reales y TURN para redes restrictivas.
- PWA instalable en Android desde el navegador y carcasa básica disponible sin conexión.

## Requisitos

- Node.js 20 o superior.
- PostgreSQL 14 o superior.
- npm 10 o superior.

## Instalación

1. Ejecuta `npm install`.
2. Copia `.env.example` a `.env`.
3. Configura `DATABASE_URL` y un `JWT_SECRET` aleatorio y robusto.
4. Crea una base de datos PostgreSQL llamada `losrisas`.
5. Ejecuta `npm run db:init` para crear o actualizar el esquema. Las columnas nuevas de archivos se añaden con `IF NOT EXISTS`; no se borran tablas ni registros.
6. Ejecuta `npm run dev`.
7. Abre `http://localhost:3000`.

La primera cuenta se crea desde la pestaña «Crear familia». El endpoint `/api/auth/bootstrap` solo funciona mientras no exista ningún usuario.

## Almacenamiento de archivos

Si no configuras Supabase Storage, los archivos se guardan en `backend/uploads` para desarrollo local. Para producción, configura `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` y un bucket privado cuyo nombre coincida con `SUPABASE_STORAGE_BUCKET`.

Los archivos se asocian al chat, recuerdo o momento donde se publican. Las descargas requieren sesión y se autorizan según la propiedad del archivo o la pertenencia al chat/familia. El límite por defecto es 50 MB por archivo (`MAX_FILE_SIZE_MB`).

## Seguridad y producción

- La sesión del navegador utiliza una cookie `HttpOnly`; el frontend no almacena el JWT en `localStorage`.
- No publiques `.env` ni expongas `SUPABASE_SERVICE_ROLE_KEY` en el frontend.
- En producción usa HTTPS y `COOKIE_SECURE=true`, un `JWT_SECRET` fuerte y una base de datos persistente.
- Configura un servidor TURN para mejorar las llamadas cuando los dispositivos estén detrás de NAT o redes restrictivas.
- Haz copias de seguridad y prueba permisos con cuentas de prueba antes de almacenar contenido familiar real.
- Las cuentas infantiles deben estar supervisadas por un adulto responsable.

## Sesión

La sesión se mantiene mediante una cookie segura `HttpOnly` durante `SESSION_DAYS` días (365 por defecto). La cookie se renueva automáticamente al utilizar la aplicación cuando queda menos de la mitad de su vigencia. La sesión termina al cerrar sesión o si la cuenta se desactiva.

## Pruebas

- `npm run check`: comprobación sintáctica de los archivos JavaScript.
- `npm run test:node`: pruebas nativas de Node que no requieren dependencias adicionales.
- `npm test`: suite Vitest; requiere `npm install`.

## Límites conocidos

- Las llamadas WebRTC no se han validado entre dos móviles y no hay TURN configurado.
- LOLA realiza búsqueda y resúmenes locales básicos; no es una IA generativa.
- Las encuestas con opciones y votos no están habilitadas en la interfaz.
- No hay cifrado de extremo a extremo, notificaciones push, árbol genealógico ni moderación avanzada.
- El modo offline conserva la carcasa de la aplicación; chats, archivos y datos necesitan conexión.
