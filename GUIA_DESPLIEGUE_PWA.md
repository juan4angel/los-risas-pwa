# LOS RISAS — publicación PWA (guía de despliegue)

## Qué prepara este paquete

- El mismo servidor Node sirve la web, la API y Socket.IO bajo un único dominio HTTPS.
- `render.yaml` define un servicio Node gratuito en Render y genera automáticamente `JWT_SECRET`.
- `/healthz` comprueba la conexión con PostgreSQL.
- La PWA ya incluye manifiesto, iconos, service worker y botón de instalación.

## Servicios externos necesarios

1. Un proyecto PostgreSQL independiente para Los Risas (no reutilizar la base de otra aplicación).
2. Un proyecto Supabase independiente o un almacenamiento compatible. Crear un bucket privado llamado `losrisas`.
3. Un servicio Render para alojar Node. El plan gratuito puede suspender el servicio por inactividad y tardar en despertar; no equivale a disponibilidad permanente.

## Pasos de despliegue

1. Subir esta carpeta `LosRisas` a un repositorio GitHub propio.
2. En Render, crear un Blueprint desde ese repositorio y seleccionar `render.yaml`.
3. En las variables que Render solicite, introducir `DATABASE_URL`, `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` del proyecto NUEVO de Los Risas. No introducir claves en GitHub ni en archivos del frontend.
4. Confirmar que el dominio asignado coincide con `APP_URL`, `FRONTEND_URL` y `CORS_ORIGINS`. Si Render asigna otro dominio, actualizar esos tres valores en el panel.
5. En la consola SQL de PostgreSQL, ejecutar el esquema de `backend/database/schema.sql`, o usar `npm run db:init` desde un entorno con acceso a la base. Revisar el resultado antes de crear usuarios.
6. Crear el bucket Supabase `losrisas` como privado. No habilitar acceso público.
7. Esperar a que Render indique servicio disponible y comprobar `https://TU-DOMINIO/healthz`; debe devolver `{"status":"ok","app":"Los Risas"}`.
8. Abrir la URL HTTPS en Chrome Android. Menú ⋮ → «Instalar aplicación» o «Añadir a pantalla de inicio».
9. Crear la familia y la primera cuenta Fundador. Después, invitar a los demás familiares.

## Importante sobre el coste y la disponibilidad

La configuración usa el plan gratuito de Render, sujeto a sus límites y cambios. Puede dormir tras inactividad y no garantiza servicio continuo. PostgreSQL y almacenamiento deben elegirse en niveles gratuitos con límites revisados antes de introducir fotos o vídeos familiares. Las llamadas de vídeo pueden necesitar un TURN externo; no están validadas entre dos teléfonos.

## Estado de esta entrega

Preparación técnica de despliegue y PWA. No se ha publicado el servicio, no se ha creado una base de datos ni se han configurado credenciales. La PWA solo se podrá instalar desde una URL HTTPS activa después de completar esos pasos.
