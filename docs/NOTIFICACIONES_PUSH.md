# Notificaciones Push de Los Risas

## Variables de Render

En el servicio web de Render → Environment, añade:

- `VAPID_PUBLIC_KEY`: clave pública VAPID generada para este proyecto.
- `VAPID_PRIVATE_KEY`: clave privada correspondiente. **Secreta; nunca la publiques ni la añadas al repositorio.**
- `VAPID_SUBJECT`: `mailto:juanangelgarciajimenez4@gmail.com` (o una URL HTTPS de contacto).

Mantén el mismo par de claves de forma permanente. Si se cambia, los dispositivos deberán volver a suscribirse.

## Base de datos

La tabla `push_subscriptions` se crea de forma idempotente al arrancar el backend. Guarda una suscripción por endpoint/dispositivo y la vincula al usuario autenticado. No elimina chats, mensajes ni usuarios.

## Activación

En Android, abre Los Risas instalado o en Chrome y pulsa «Activar notificaciones». En iPhone/iPad se requiere iOS/iPadOS 16.4 o posterior y añadir primero la PWA a la pantalla de inicio; después abre su icono y acepta el permiso.

Las notificaciones se entregan mediante Web Push y el service worker, incluso cuando la interfaz no está abierta, sujeto a conectividad, permisos y las políticas de ahorro de batería del sistema.

## Seguridad y privacidad

- Suscribir y cancelar requieren la sesión actual.
- Una suscripción sólo se puede eliminar desde la cuenta propietaria.
- El remitente queda excluido de los avisos de su mensaje.
- Los endpoints que devuelven 404/410 se eliminan automáticamente.
- El servidor no envía Push si no están configuradas las tres variables VAPID.
