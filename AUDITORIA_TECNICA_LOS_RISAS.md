# Auditoría técnica de LOS RISAS

**Alcance:** lectura del volcado `LOS_RISAS_TODO_EL_CODIGO.txt` y contraste con el ZIP original que contiene los 54 archivos, incluidos los dos PNG binarios. Se inspeccionaron los archivos fuente, rutas, controladores, servicios, middleware, SQL, HTML, JS, CSS, PWA y tests. Se realizaron comprobaciones estáticas de sintaxis JavaScript y JSON. No se dispuso de PostgreSQL, dependencias instaladas ni dos dispositivos para pruebas de integración.

## Resultado ejecutivo verificable

- El ZIP contiene 54 archivos. No hay archivos fuente JS/CSS/HTML vacíos. `backend/uploads/.gitkeep` está vacío de forma intencionada.
- Los iconos del ZIP original **sí son PNG válidos**: 192×192 y 512×512. El archivo TXT no incluye sus bytes y por eso los representa como notas binarias; esto no significa que falten en el ZIP.
- Todos los JavaScript originales pasan `node --check`; `package.json` y `manifest.json` son JSON válidos.
- No se pudo ejecutar `npm test`: no hay `node_modules` en el entorno de auditoría. Tampoco se pudo ejecutar el SQL contra PostgreSQL porque no hay servidor/cliente `psql` disponible.
- El código tiene una base funcional para autenticación, chats de texto, estados de texto, recuerdos, familia/invitaciones, administración básica y señalización WebRTC. No equivale todavía a una red social familiar terminada.

## Inventario completo (54 archivos)

Tamaños aproximados del ZIP original; los tamaños de los archivos modificados corresponden a la versión corregida incluida en este paquete.

| Ruta | Tipo / tamaño aprox. | Función | Dependencias principales | Estado |
|---|---:|---|---|---|
| `README.md` | Markdown · 2,4 KB | Instalación, alcance y despliegue | Ninguna | Completo como documentación; alcance ampliado en esta versión |
| `package.json` | JSON · 1,0 KB | Scripts y dependencias Node | Express, Socket.IO, pg, Supabase SDK, bcrypt, JWT, Multer, Vitest, etc. | Configurado; no hay lockfile |
| `.env.example` | Config · 0,9 KB | Variables de entorno | Backend | Completo como plantilla; faltan valores reales de despliegue |
| `.gitignore` | Texto · 0,14 KB | Excluye secretos y dependencias | Git | Correcto |
| `frontend/index.html` | HTML · 4,4 KB | Inicio y resumen familiar | CSS, `app.js`, Socket.IO | Parcial; navegación y estadísticas, no feed completo |
| `frontend/login.html` | HTML · 2,6 KB | Login, registro por invitación y bootstrap | `auth.js`, `api.js`, CSS | Implementado; requiere backend y DB |
| `frontend/chats.html` | HTML · 4,9 KB | Lista, conversación y formulario | `app.js`, API, Socket.IO | Parcial; texto, sin adjuntos ni respuestas visibles |
| `frontend/llamadas.html` | HTML · 3,9 KB | Selección de familiar, voz/vídeo y estado | `app.js`, Socket.IO, WebRTC | Parcial; señalización escrita, no validación real |
| `frontend/estados.html` | HTML · 3,5 KB | Crear y listar estados | `app.js`, API | Parcial; solo texto; encuesta no interactiva |
| `frontend/recuerdos.html` | HTML · 4,2 KB | Crear recuerdos y buscar con LOLA | `app.js`, API | Parcial; texto/metadatos, sin adjuntar fotos desde UI |
| `frontend/familia.html` | HTML · 3,7 KB | Lista de miembros e invitaciones | `app.js`, API | Parcial; no hay árbol genealógico |
| `frontend/admin.html` | HTML · 3,1 KB | Panel y gestión básica de roles | `app.js`, API | Parcial; métricas y roles, sin moderación ni auditoría |
| `frontend/manifest.json` | JSON · 0,52 KB | Metadatos de instalación PWA | Iconos PNG | Correcto; iconos del ZIP válidos |
| `frontend/service-worker.js` | JS · 1,2 KB | Caché de carcasa y fallback offline | Cache API | Parcial; caché básica, sin datos/API offline |
| `frontend/js/api.js` | JS · 1,3 KB | Fetch, token local, errores, escape HTML | Fetch, localStorage | Funcional; token en localStorage aumenta impacto de XSS |
| `frontend/js/auth.js` | JS · 1,1 KB | Formularios de autenticación | `api.js` | Funcional a nivel de cliente |
| `frontend/js/app.js` | JS · 18,2 KB | Lógica de todas las pantallas, chat, llamadas | `api.js`, Socket.IO, WebRTC, DOM | Parcial; varios controles/funciones no conectados |
| `frontend/css/variables.css` | CSS · 0,37 KB | Variables de diseño | Ninguna | Implementado |
| `frontend/css/base.css` | CSS · 0,73 KB | Estilos base | Variables | Implementado |
| `frontend/css/components.css` | CSS · 2,15 KB | Componentes visuales | Variables/base | Implementado |
| `frontend/css/layout.css` | CSS · 6,13 KB | Estructura de pantallas | CSS base | Implementado |
| `frontend/css/responsive.css` | CSS · 2,16 KB | Adaptación móvil | CSS base/layout | Implementado |
| `frontend/css/abuela.css` | CSS · 1,2 KB | Modo de accesibilidad visual | CSS base | Parcial; solo estilos, sin controles avanzados |
| `frontend/assets/icons/icon-192.png` | PNG · 1,2 KB | Icono PWA 192 | Manifest | Válido, 192×192 RGB |
| `frontend/assets/icons/icon-512.png` | PNG · 5,1 KB | Icono PWA 512 | Manifest | Válido, 512×512 RGB |
| `backend/server.js` | JS · 2,3 KB | Arranque Express, Helmet, CORS, estáticos y Socket.IO | Express, Helmet, CORS, pino, rate-limit, config | Implementado; ruta local depende del directorio de trabajo |
| `backend/routes/index.js` | JS · 3,0 KB | Declaración de rutas HTTP | Controladores y middleware | Todas las rutas declaradas tienen función asociada; algunas no tienen UI |
| `backend/socket/index.js` | JS · 2,2 KB | Auth socket, salas chat, señalización llamada | Socket.IO, JWT, PostgreSQL | Parcial; eventos de chat y llamada presentes |
| `backend/controllers/auth.controller.js` | JS · 3,4 KB | Bootstrap, registro, login, logout, perfil actual | Auth service, JWT, PostgreSQL | Original con carreras en bootstrap/registro; corregido en paquete |
| `backend/controllers/users.controller.js` | JS · 1,5 KB | Listar usuarios, perfil y roles | PostgreSQL, roles | Parcial; política de administración reforzada en paquete |
| `backend/controllers/invitations.controller.js` | JS · 1,1 KB | Crear y listar invitaciones | PostgreSQL, generador código | Original permitía a admin invitar admin; restringido en paquete |
| `backend/controllers/chats.controller.js` | JS · 4,4 KB | Crear chats, listar, enviar/editar/borrar mensajes | PostgreSQL, chat service, Socket.IO | Implementado para texto; sin adjuntos ni recibos |
| `backend/controllers/calls.controller.js` | JS · 3,2 KB | Crear, aceptar, finalizar e historial de llamadas | PostgreSQL, Socket.IO | Parcial; corregido que el emisor no acepte su propia llamada |
| `backend/controllers/states.controller.js` | JS · 1,0 KB | Crear/listar estados de 24 h | PostgreSQL | Parcial; sin votos, vistas, likes o multimedia funcional |
| `backend/controllers/memories.controller.js` | JS · 2,1 KB | Crear/listar recuerdos y aniversarios | PostgreSQL, memory service | Parcial; sin edición/borrado ni archivos integrados |
| `backend/controllers/family.controller.js` | JS · 0,91 KB | Lista familiar y preferencias | PostgreSQL | Parcial; no árbol familiar; ajustes sin UI |
| `backend/controllers/lola.controller.js` | JS · 1,5 KB | Búsqueda en recuerdos y resumen local de chat | PostgreSQL | No es IA generativa; plantillas locales |
| `backend/controllers/uploads.controller.js` | JS · 0,71 KB | Subida de archivo | Storage, Multer, PostgreSQL | Original sin validación real de contenido ni descarga protegida; reforzado en paquete |
| `backend/controllers/admin.controller.js` | JS · 0,58 KB | Estadísticas del panel | PostgreSQL | Implementado de forma básica |
| `backend/middleware/authenticate.js` | JS · 0,82 KB | Verificación JWT | jsonwebtoken | Original confiaba en rol del JWT; ahora consulta usuario activo y rol actual |
| `backend/middleware/authorize.js` | JS · 0,57 KB | Restricción por roles | Express | Implementado; `minimumRole` no se usa |
| `backend/middleware/upload.js` | JS · 0,42 KB | Multer memoria, tamaño y MIME allowlist | Multer, env | Parcial; la firma se valida después en controller corregido |
| `backend/middleware/error-handler.js` | JS · 0,48 KB | 404 y errores | Express | Implementado; registra error completo en consola |
| `backend/config/env.js` | JS · 2,16 KB | Carga y valida entorno | dotenv | Parcial; varias variables declaradas no se usan |
| `backend/config/database.js` | JS · 0,60 KB | Pool PostgreSQL y helper query | pg | Implementado; no se probó conexión real |
| `backend/config/storage.js` | JS · 1,68 KB | Supabase Storage o disco local | Supabase SDK, fs | Parcial; corregida extensión de archivo; requiere pruebas con bucket |
| `backend/services/auth.service.js` | JS · 1,18 KB | Hash de contraseña, credenciales, códigos | bcryptjs, crypto, PostgreSQL | Implementado; createUser queda sin uso tras transacciones corregidas |
| `backend/services/chat.service.js` | JS · 0,78 KB | Membresía y listado de chats | PostgreSQL | Implementado |
| `backend/services/memory.service.js` | JS · 0,49 KB | Clasificación por palabras/mes | JS | Implementado con error lógico: cualquier recuerdo fechado en diciembre se clasifica Navidad |
| `backend/database/schema.sql` | SQL · 4,1 KB | Tablas, claves y relaciones | PostgreSQL, pgcrypto | Estructura presente; se añadieron índices y checks en paquete corregido |
| `backend/database/init.js` | JS · 0,42 KB | Ejecutar schema SQL | pg, fs | Implementado; no probado contra instancia real |
| `backend/uploads/.gitkeep` | Vacío · 0 B | Mantener carpeta en Git | Git | Vacío intencionado, no es código faltante |
| `tests/memory.test.js` | JS · 0,46 KB | 3 tests de clasificación | Vitest, memory service | Muy limitado; no cubre caso diciembre |
| `tests/permissions.test.js` | JS · 0,60 KB | 3 tests de jerarquía simulada | Vitest | No prueba el middleware real ni endpoints |

## 3. Rutas Express

El router original contiene **33 rutas**. En el paquete corregido se añade `GET /api/files/:id`, por lo que hay **34**.

| Método | Ruta | Controlador / función | Frontend |
|---|---|---|---|
| GET | `/api/health` | inline health | No; monitor externo |
| POST | `/api/auth/bootstrap` | auth.bootstrap | Sí, formulario crear familia |
| POST | `/api/auth/register` | auth.register | Sí, registro por invitación |
| POST | `/api/auth/login` | auth.login | Sí, login |
| POST | `/api/auth/logout` | auth.logout | Sí, salir |
| GET | `/api/auth/me` | auth.me | Sí, inicialización |
| GET | `/api/users` | users.listUsers | Sí, selector chat y llamadas |
| PATCH | `/api/users/me` | users.updateProfile | No; no hay formulario de perfil |
| PATCH | `/api/users/:id/role` | users.updateRole | Sí, panel Fundador |
| POST | `/api/invitations` | invitations.createInvitation | Sí, Familia |
| GET | `/api/invitations` | invitations.listInvitations | No |
| GET | `/api/chats` | chats.getChats | Sí |
| POST | `/api/chats` | chats.createChat | Sí |
| GET | `/api/chats/:id/messages` | chats.getMessages | Sí |
| POST | `/api/chats/:id/messages` | chats.sendMessage | Sí |
| PATCH | `/api/messages/:messageId` | chats.editMessage | Sí |
| DELETE | `/api/messages/:messageId` | chats.deleteMessage | Sí |
| GET | `/api/memories` | memories.listMemories | Sí |
| POST | `/api/memories` | memories.createMemory | Sí |
| GET | `/api/memories/anniversaries` | memories.anniversaryMemories | Sí |
| GET | `/api/calls` | calls.history | Sí |
| POST | `/api/calls` | calls.createCall | Sí |
| POST | `/api/calls/:id/accept` | calls.acceptCall | Sí |
| POST | `/api/calls/:id/end` | calls.endCall | Sí |
| GET | `/api/states` | states.listStates | Sí |
| POST | `/api/states` | states.createState | Sí |
| GET | `/api/family` | family.getFamily | Sí |
| GET | `/api/settings` | family.getSettings | Sí |
| PUT | `/api/settings` | family.saveSettings | No; sin pantalla de ajustes |
| GET | `/api/lola/search` | lola.searchLola | Sí |
| GET | `/api/lola/chats/:chatId/summary` | lola.summarizeChat | No; sin botón/resumen en chat |
| POST | `/api/uploads` | uploads.uploadFile | No; ningún formulario de subida |
| GET | `/api/files/:id` | uploads.downloadFile (nuevo) | No; para acceso autenticado al archivo |
| GET | `/api/admin/dashboard` | admin.dashboard | Sí |

**Rutas rotas/sin controlador:** no se encontró una ruta declarada que apunte a un método inexistente. `health` es inline, no necesita controlador. La ejecución real de todas las rutas queda sin verificar porque no hay PostgreSQL ni dependencias instaladas.

**Métodos:** GET, POST, PUT, PATCH y DELETE están presentes. No hay endpoints para editar/borrar estados o recuerdos, borrar chats, administrar miembros, reacciones, votos, ni borrar usuarios.

## 4. Socket.IO

Eventos identificados en el código original:

- Cliente → servidor: `chat:join`, `chat:leave`, `call:join`, `call:signal`.
- Servidor → cliente: `message:new`, `message:updated`, `message:deleted`, `call:incoming`, `call:accepted`, `call:signal`, `call:ended`.
- Los nombres usados por frontend y backend coinciden para los eventos que sí se utilizan.
- `chat:leave` está implementado en servidor pero el cliente no lo emite. `call:join` crea sala `call:<id>` pero no se usa para emitir; la señalización se manda a `user:<id>`.
- Autenticación original: JWT por handshake `auth.token` o cookie; el token se verifica. No comprobaba que el usuario siguiera activo ni refrescaba su rol desde DB. En el paquete corregido se consulta usuario activo en PostgreSQL.
- Chat: la sala se permite solo si existe membresía en `chat_members`; los mensajes se emiten desde REST a `chat:<id>`. El cliente se une al abrir chat.
- Limitaciones: no hay ACK de entrega, reintento, persistencia de eventos, indicador escribiendo, leído/entregado, control de frecuencia por evento ni limpieza automática de salas al cambiar de chat.

## 5. WebRTC

- `createOffer`: sí aparece en el cliente que inicia cuando recibe `call:accepted`.
- `createAnswer`: sí aparece en el cliente receptor al recibir una descripción de tipo `offer`.
- ICE: `onicecandidate`, envío `call:signal`, cola de candidatos tempranos y `addIceCandidate` aparecen implementados.
- Señalización: Socket.IO valida que emisor y destinatario estén asociados a la llamada y que la llamada siga `active` o `ringing`.
- Voz/vídeo: `getUserMedia({audio:true, video: callType==='video'})` y `RTCPeerConnection` aparecen en el código.
- Corrección añadida: solo el destinatario, no quien inició la llamada, puede aceptar una llamada entrante.
- Falta: TURN no viene configurado (`TURN_SERVER_URL` vacío), rechazo de llamada, timeout de llamada, reconexión, estados de conexión, control de permisos y limpieza en desconexión. No se probó llamada real entre dos teléfonos; por tanto no se declara funcional.

## 6. PostgreSQL

Tablas: `users`, `invitations`, `chats`, `chat_members`, `messages`, `memories`, `states`, `calls`, `call_participants`, `files`.

- Todas tienen clave primaria; `chat_members` y `call_participants` usan clave primaria compuesta.
- Relaciones FK: usuarios/invitaciones; invitaciones creador y usuario canjeador; chats creador; miembros a chat/usuario; mensajes a chat/emisor/respuesta; recuerdos y estados a usuario; llamadas a creador; participantes a llamada/usuario; archivos a propietario.
- Restricciones: roles y tipo de chat; visibilidad de recuerdos/estados; tipos de llamada; unicidad de username, hash de invitación y pares miembro-chat/participante-llamada.
- Índices originales: `messages(chat_id,created_at DESC)` y `memories(taken_at DESC)`; claves únicas/PK también crean índices.
- Mejoras añadidas al SQL corregido: índice parcial único para que una invitación solo pueda vincular una cuenta, índices de membresía por usuario, expiración de estados, llamadas por usuario, archivos por propietario y recuerdos por visibilidad/fecha; checks de estado de llamada, tipo de estado y almacenamiento/tamaño de archivo.
- Mejoras pendientes: índices en `memories.user_id`, `states.user_id`, `invitations.created_by`, `chats.created_by`, `messages.sender_id`, política de borrado/retención, relación formal entre `files` y recuerdos/mensajes, y `family_id` si se quiere alojar más de una familia en una misma base.
- El esquema es de una única familia lógica: no existe `family_id` ni aislamiento multi-familia.

## 7. Autenticación y permisos

- Hash de contraseñas: bcryptjs con coste 12.
- JWT firmado con `JWT_SECRET`, issuer `los-risas`, expiración configurada por `JWT_ACCESS_EXPIRES` (15m por defecto).
- Cookie `lr_access`: HttpOnly, SameSite configurable (lax por defecto), Secure configurable.
- El token también se devuelve en JSON y se guarda en localStorage: riesgo añadido si aparece una XSS.
- `JWT_REFRESH_EXPIRES` está en `.env.example`, pero no hay refresh token ni endpoint de renovación.
- Roles: `fundador`, `administrador`, `familiar`, `infantil`; middleware `allowRoles` se aplica a panel, invitaciones y cambio de roles.
- Original: el rol se leía del JWT; un rol revocado podía seguir teniendo privilegios hasta que expirase el token. Corrección añadida: middleware REST y handshake Socket.IO consultan usuario activo y rol actual en DB.
- Original: bootstrap no bloqueaba la tabla durante el conteo y el alta; dos solicitudes concurrentes podían crear varios Fundadores. Corrección añadida: transacción y bloqueo exclusivo de tabla.
- Original: canje de invitación se hacía en SELECT, INSERT y UPDATE separados. Corrección añadida: transacción y `SELECT ... FOR UPDATE`.
- Corrección de permisos: un Administrador no puede asignar ni modificar otros Administradores; solo Fundador.
- Pendiente: recuperación/cambio de contraseña, revocación global de sesiones, refresh token, MFA, auditoría de cambios y política de cuentas infantiles.

## 8. Seguridad

- **SQL Injection:** consultas observadas usan parámetros `$1`, `$2`, etc. No se encontró concatenación directa de valores de usuario en sentencias SQL.
- **XSS:** las interpolaciones dinámicas del frontend usan `escapeHtml` en los datos principales antes de asignarlos a `innerHTML`. No se observó un vector directo en los campos inspeccionados; almacenar JWT en localStorage sigue aumentando el impacto de una futura XSS.
- **CSRF:** cookie SameSite=Lax y CORS restringido ayudan, pero no hay token CSRF ni comprobación explícita de Origin para métodos mutadores. Riesgo residual si cambia el despliegue/cookie o existe un origen same-site comprometido.
- **Autorización:** membership check para chats y participante check para llamadas. Originalmente rol JWT obsoleto; corregido en paquete. La lista `/users` está disponible para cualquier usuario autenticado, acorde con el selector familiar, pero expone nombre/username/rol a todos los miembros.
- **Subidas:** original confiaba en `mimetype`, que el cliente puede falsificar, y servía `backend/uploads` como estático público. Corrección añadida: comprobación de firmas de contenido para formatos permitidos y descarga local autenticada por propietario; se eliminó el estático público.
- **Pendiente en archivos:** antivirus, cuota por usuario, límites de almacenamiento, escaneo de metadatos, normalización estricta de nombre visible y política de retención. Supabase service role debe permanecer solo en servidor.
- **Socket:** no había rate limit ni límite de tamaño específico para señalización. En el paquete se añade límite de tamaño de payload y validación básica de tipos; falta rate limiting por socket.
- **Otros:** no hay E2EE; Helmet/CSP está configurado; CORS restringe orígenes; API tiene rate limit general y login/bootstrap/register tienen limitador adicional.

## 9. Frontend: botones, formularios y navegación

- Navegación entre páginas existe y apunta a los HTML incluidos.
- Formularios conectados: login, registro, bootstrap, crear chat, enviar mensaje, crear estado, crear recuerdo, búsqueda LOLA, crear invitación, llamada y cambio de rol.
- Botón `emoji-btn` no tenía listener en original; en paquete corregido inserta un emoji simple. No es un selector de emojis.
- Botones de editar/borrar mensajes sí llaman a PATCH/DELETE.
- `refresh-messages` sí actualiza manualmente.
- Botón de invitar solo se muestra para roles admin/fundador; API exige rol.
- Botones/funciones no implementados: subir adjuntos desde chats/recuerdos/estados, encuestas con votos, respuestas a mensajes en UI, cambiar perfil desde pantalla, pantalla de ajustes, ver resumen LOLA de chat, árbol familiar, reacciones y notificaciones.
- Los diálogos nativos de nuevo chat e invitación existen; se cierran con `data-close-dialog`.

## 10. PWA

- Manifest JSON válido, `start_url` y `scope` `/`, `display: standalone`, orientación portrait.
- Los dos iconos del ZIP original son PNG válidos en dimensiones declaradas.
- Service worker usa `cache.addAll` para HTML/CSS/JS y fallback de navegación. No cachea respuestas API; por tanto el contenido dinámico no funciona offline.
- Se añadieron los iconos y el propio service worker al precache en el paquete corregido.
- Requiere HTTPS en producción. La instalabilidad no se pudo verificar en navegador real desde esta auditoría.

## 11. LOLA

- Búsqueda: SQL `ILIKE` sobre título, descripción y categoría de recuerdos visibles para el usuario.
- Resumen: toma hasta 30 mensajes y devuelve un texto concatenado con un aviso de resumen local.
- No llama a ningún proveedor de IA. `LOLA_ENABLED`, `LOLA_PROVIDER`, `LOLA_API_KEY` y `LOLA_MODEL` no están conectados a una implementación. No reconoce fotos, no entiende lenguaje natural más allá de búsqueda textual y no resume semánticamente.

## 12. Estados

- Backend: crear/listar estados, expiración de 24 horas, visibilidad family/private en consulta.
- Frontend: formulario de texto y selector `poll` presentado como “Encuesta (texto)”.
- No hay votos, opciones, conteos, vistas, likes, respuestas, edición/borrado, fotos/vídeos/audio subidos ni UI para visibilidad privada.

## 13. Recuerdos

- Backend: título, descripción, categoría, URL de archivo opcional, fecha tomada; lista y aniversarios del día.
- Clasificación automática por expresiones regulares; no es IA. Error: cualquier fecha en diciembre se marca Navidad, aunque el texto no tenga relación.
- LOLA puede buscar por texto. No hay indexado semántico, edición, borrado, álbum físico, ni subida conectada desde formulario.
- No existe restricción para impedir que el cliente pase un `fileUrl` arbitrario; conviene cambiarlo a `fileId` validado contra `files`.

## 14. Panel de administración

- Estadísticas de usuarios activos, chats, mensajes y recuerdos.
- Lista de usuarios y cambio de rol desde Fundador.
- Invitaciones desde Familia.
- No hay auditoría, bloqueo/desactivación, gestión de contenido, reportes, moderación, logs de actividad ni panel de llamadas.

## 15. Archivos y almacenamiento

- Multer usa memoria, un archivo por solicitud, límite por defecto 50 MB y allowlist MIME.
- Supabase Storage usa service role desde backend y bucket configurado; genera signed URL de una hora.
- Fallback local guarda en `backend/uploads`.
- Original: ruta `/uploads` pública y sin autenticación; corregido: acceso local a través de `/api/files/:id` y solo propietario. Se añadió validación de firma básica.
- No existe interfaz frontend que envíe `FormData` a `/api/uploads`, ni asociación de archivo con chat/recuerdo/estado. Por eso adjuntos no están implementados en la experiencia de usuario.

## 16. Tests y cobertura

- `memory.test.js`: 3 pruebas de reglas de clasificación.
- `permissions.test.js`: 3 pruebas de una jerarquía duplicada dentro del test; no importa ni prueba `authorize.js`.
- No hay pruebas de auth, rutas Express, PostgreSQL, transacciones, permisos por recurso, Socket.IO, WebRTC, uploads, PWA ni frontend.
- Cobertura aproximada del comportamiento real: muy baja, inferior al 10% de los módulos/áreas funcionales; no hay reporte de cobertura configurado.
- Comprobación estática realizada: todos los JS pasan `node --check`; package y manifest pasan parseo JSON.
- No se ejecutó Vitest ni integración porque no existe `node_modules`; no hay servidor PostgreSQL disponible.

## 17. Clasificación final

### ✅ Funciona según el código (no significa validado en producción)
- Estructura completa de proyecto y pantallas HTML.
- Formularios cliente para login/registro/bootstrap.
- Hash bcrypt y JWT/cookie.
- CRUD parcial de chats/mensajes de texto: crear/listar/enviar/editar/borrar propios.
- Broadcast de mensajes a salas Socket.IO con comprobación de pertenencia.
- Lista de familia, invitaciones y roles básicos.
- Crear/listar estados de texto con caducidad.
- Crear/listar recuerdos y consulta de aniversarios.
- Búsqueda de recuerdos y resumen local de LOLA.
- Panel de estadísticas.
- PWA shell y manifest; iconos válidos en ZIP.
- Subida backend existe; el paquete añade controles y descarga autenticada.

### ⚠️ Incompleto
- WebRTC: código de offer/answer/ICE presente, no probado en dos dispositivos y sin TURN configurado.
- Tiempo real: eventos coinciden, pero sin ACK, reintento, presencia, typing ni recibos.
- PWA offline: carcasa, no datos ni acciones offline.
- Almacenamiento: falta integración en formularios de UI y vínculo archivo-contenido.
- Ajustes y perfil: endpoints, sin pantallas.
- Estados/recuerdos: faltan interacciones y gestión completa.
- Administración: básica.

### ❌ No implementado o roto como funcionalidad anunciada
- LOLA con IA generativa.
- Encuestas interactivas con opciones y votos.
- Adjuntos en chats y formularios de recuerdos/estados.
- Árbol genealógico.
- E2EE, notificaciones push, presencia/confirmaciones de lectura.
- Rechazo/timeout/reconexión de llamadas.
- Renovación JWT pese a variable de refresh configurada.
- Gestión completa de perfiles, preferencias desde UI y moderación.

### 🔒 Seguridad prioritaria
- Corregidos en paquete: carrera de bootstrap, carrera de canje de invitación, roles obsoletos en JWT, autorización para promover administradores, aceptación propia de llamada, exposición pública de archivos locales y validación de firma básica de uploads.
- Pendientes: CSRF explícito, abandonar token localStorage por cookie HttpOnly exclusiva, rate limit Socket.IO, antivirus/cuotas, revocación de sesiones, E2EE y auditoría.

### 🚀 Mejoras recomendadas por orden
1. Desplegar en entorno de pruebas con PostgreSQL y ejecutar migraciones; no usar datos familiares reales aún.
2. Crear pruebas de integración para bootstrap/registro, permisos, chats, invitaciones y archivos.
3. Completar archivos: selector/subida en frontend, relación `files` con mensajes/recuerdos/estados, permisos familiares y borrado seguro.
4. Terminar estados y recuerdos (votos, visibilidad, edición/borrado, reacciones).
5. Completar WebRTC con TURN, rechazo, timeout, reconexión y pruebas Android↔Android/iPhone.
6. Implementar LOLA real solo si se elige proveedor y se protege la privacidad; actualmente es búsqueda local.
7. Añadir refresh/revocación de sesión, CSRF/Origin, limitación de Socket.IO y política de protección de menores.

## 18. Porcentaje real de completitud

**Estimación: 45% del producto familiar completo que describe el proyecto, no 45% de archivos.**

Criterio: se considera una función completa solo cuando tiene UI, backend, persistencia y controles básicos; parcial si existe solo una parte; no implementada si está ausente o es una simulación textual. La base técnica y varias funciones esenciales están presentes, pero faltan adjuntos de usuario, encuestas reales, árbol familiar, IA, administración avanzada, hardening de seguridad y pruebas de integración. El porcentaje no es una métrica automatizada y no debe interpretarse como certificación de calidad.

## 19. Archivos corregidos incluidos

El ZIP corregido conserva el proyecto y modifica: `README.md`, `package.json`, `backend/server.js`, `backend/routes/index.js`, `backend/socket/index.js`, `backend/controllers/auth.controller.js`, `backend/controllers/users.controller.js`, `backend/controllers/invitations.controller.js`, `backend/controllers/calls.controller.js`, `backend/controllers/uploads.controller.js`, `backend/middleware/authenticate.js`, `backend/config/storage.js`, `backend/database/schema.sql`, `frontend/js/app.js` y `frontend/service-worker.js`.

Las correcciones pasan comprobación estática de sintaxis JS y JSON. No se afirma que estén probadas contra una base PostgreSQL real ni desplegadas.


## 20. Segunda intervención (15-12-2026)

Cambios aplicados sobre el ZIP recibido:

- Se conectaron los formularios de chat, recuerdos y momentos con el endpoint de subida de archivos.
- Los archivos se asocian en PostgreSQL al chat, recuerdo o estado que los utiliza; se añadieron columnas e índices con `ALTER TABLE ... IF NOT EXISTS` para actualizar instalaciones existentes sin borrar datos.
- La descarga comprueba que el usuario sea propietario, miembro del chat o miembro de la familia cuando el recuerdo/estado tiene visibilidad familiar. Los elementos privados siguen limitados a su propietario.
- Los mensajes pueden contener texto, archivo o ambos; la interfaz muestra un enlace de descarga protegido.
- Las sesiones del navegador dejaron de guardar el JWT en `localStorage`: el frontend usa la cookie `HttpOnly` ya emitida por el backend. Socket.IO se autentica con esa cookie. Se mantiene la aceptación de Bearer en el backend para compatibilidad con clientes anteriores.
- Se retiró de la interfaz la opción de encuesta hasta implementar votaciones reales, para no anunciar una función inexistente.
- Se versionó la caché PWA, se añadió el botón de instalación Android y se añadieron ajustes de áreas seguras para móviles.
- Se añadió una prueba Node nativa para clasificación de recuerdos, que no requiere instalar dependencias.

Verificación realizada: `npm run check` y `npm run test:node` pasan en el entorno de trabajo. `npm test` con Vitest y las pruebas de integración PostgreSQL siguen pendientes porque la instalación de dependencias no terminó dentro del entorno disponible y no hay base PostgreSQL configurada. No se ha desplegado ni modificado ningún servidor remoto.
