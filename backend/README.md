# Chat backend — REST + Socket.IO

Backend de mensajería en tiempo real construido con **Bun**, **Express 5**, **Socket.IO**, **PostgreSQL** y **Prisma 7**. Incluye registro e inicio de sesión con JWT, conversaciones con participantes, mensajes persistidos, historial paginado y entrega de mensajes a los usuarios conectados.

## Requisitos

- Bun 1.4.x
- Docker Desktop con Docker Compose, o una instancia local de PostgreSQL 17
- Puerto **3000** libre para la API
- Puerto **5433** para PostgreSQL (configurado en `compose.yaml`)
- Opcional: Postman o `curl` para las pruebas REST

No se necesita frontend para probar el backend.

## Estructura

```text
backend/
├── compose.yaml                 # PostgreSQL 17 en localhost:5433
├── prisma/
│   ├── schema.prisma
│   └── migrations/              # Migración inicial versionada
├── scripts/
│   └── test-chat.js             # Cliente de terminal para dos usuarios
├── src/
│   ├── app.js                   # Express, CORS, rutas y errores
│   ├── server.js                # HTTP compartido con Socket.IO
│   ├── config/                  # Entorno y Prisma Client
│   ├── controllers/
│   ├── middlewares/
│   ├── routes/
│   ├── services/                # Lógica compartida por REST y sockets
│   ├── sockets/chat.socket.js   # Autenticación, salas y eventos
│   ├── utils/
│   └── validators/
├── postman/
│   └── chat-backend.postman_collection.json
├── INFORME-PRUEBAS.md           # Matriz, evidencias y resultados
└── .env.example
```

## Configuración

1. Copia el archivo de ejemplo:

   ```bash
   cp .env.example .env
   ```

   En PowerShell:

   ```powershell
   Copy-Item .env.example .env
   ```

2. Edita `.env` y reemplaza los marcadores:

   | Variable | Uso |
   |---|---|
   | `PORT` | Puerto de la API. Por defecto `3000`. |
   | `POSTGRES_PASSWORD` | Contraseña del contenedor PostgreSQL. Docker Compose la lee desde `.env`. |
   | `DATABASE_URL` | URL de PostgreSQL. La contraseña debe coincidir con `POSTGRES_PASSWORD`. |
   | `JWT_SECRET` | Secreto de 32 caracteres o más. Genera uno nuevo; no reutilices el valor de ejemplo. |
   | `CLIENT_ORIGIN` | Origen permitido por CORS. Por defecto `http://localhost:5173`. |

   `.env` está incluido en `.gitignore`. **No publiques** `.env`, tokens vigentes ni contraseñas personales.

3. Si usas `compose.yaml`, el contenedor crea el usuario `chat` y la base `chat_db` en el puerto `5433` con la contraseña indicada en `POSTGRES_PASSWORD`. Si el volumen ya existe, mantiene la contraseña con la que se creó; en ese caso ajusta `POSTGRES_PASSWORD` y `DATABASE_URL` al mismo valor.

## Instalación y base de datos

```bash
bun install
docker compose up -d
bun run db:migrate
bun run db:generate
```

Comprobaciones útiles:

```bash
docker compose ps
bun run db:studio
```

La migración versionada está en `prisma/migrations/20261027014311_init/`. No borres la carpeta de migraciones ni el volumen de PostgreSQL si quieres conservar los datos.

## Inicio del servidor

Desarrollo con recarga automática:

```bash
bun run dev
```

Producción local:

```bash
bun run start
```

El servidor comparte un único puerto HTTP entre Express y Socket.IO:

```bash
curl http://localhost:3000/api/health
```

Respuesta esperada:

```json
{ "status": "ok", "database": "connected" }
```

## Scripts disponibles

| Comando | Descripción |
|---|---|
| `bun run dev` | Inicia el servidor con `--watch`. |
| `bun run start` | Inicia el servidor sin recarga automática. |
| `bun run db:migrate` | Aplica migraciones de Prisma. |
| `bun run db:generate` | Genera Prisma Client. |
| `bun run db:studio` | Abre Prisma Studio. |
| `bun run test:chat TOKEN ID_CONVERSACION` | Abre el cliente de terminal. |

## API REST

Todas las rutas de conversaciones y usuarios requieren:

```http
Authorization: Bearer TOKEN
```

| Método | Ruta | Descripción | Respuesta esperada |
|---|---|---|---|
| `GET` | `/api/health` | Estado del servidor y la base. | `200` |
| `POST` | `/api/auth/register` | Registro con `name`, `email`, `password`. | `201` con usuario público y token |
| `POST` | `/api/auth/login` | Login con `email`, `password`. | `200` con usuario público y token |
| `GET` | `/api/users` | Lista usuarios, excluyendo al autenticado. | `200` |
| `POST` | `/api/conversations` | Crea una conversación con `title` y `memberIds`. | `201` |
| `GET` | `/api/conversations` | Lista las conversaciones del usuario. | `200` |
| `GET` | `/api/conversations/:id/messages` | Historial paginado. Acepta `limit` (1–100, por defecto 30) y `before`. | `200` con `messages` y `nextCursor` |
| `POST` | `/api/conversations/:id/messages` | Guarda un mensaje y emite `message:new`. | `201` |

Errores habituales:

- `400`: datos inválidos, UUID inválido, mensaje vacío o cursor ajeno.
- `401`: token ausente, inválido o expirado.
- `403`: el usuario no pertenece a la conversación.
- `409`: correo ya registrado.
- `500`: error interno; no se devuelven detalles de la base de datos.

### Ejemplo de registro y login

```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Usuario 1","email":"usuario1@example.com","password":"TU_PASSWORD_DE_PRUEBA"}'
```

```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"usuario1@example.com","password":"TU_PASSWORD_DE_PRUEBA"}'
```

Guarda el `token` y el `id` del usuario en variables locales. No los incluyas en el repositorio ni en capturas públicas.

### Crear una conversación

```bash
curl -X POST http://localhost:3000/api/conversations \
  -H "Authorization: Bearer $TOKEN_JUNIOR" \
  -H "Content-Type: application/json" \
  -d '{"title":"Prueba","memberIds":["ID_DE_ANA"]}'
```

### Enviar y consultar mensajes

```bash
curl -X POST http://localhost:3000/api/conversations/$ID_CONVERSACION/messages \
  -H "Authorization: Bearer $TOKEN_JUNIOR" \
  -H "Content-Type: application/json" \
  -d '{"content":"Hola Ana"}'
```

```bash
curl "http://localhost:3000/api/conversations/$ID_CONVERSACION/messages?limit=2" \
  -H "Authorization: Bearer $TOKEN_JUNIOR"
```

## Socket.IO

El cliente se conecta al mismo puerto del servidor y envía el JWT en `auth.token`:

```javascript
import { io } from "socket.io-client";

const socket = io("http://localhost:3000", {
  auth: { token: TOKEN },
});
```

Al conectar:

1. El servidor verifica el JWT y que el usuario exista.
2. Guarda el ID en `socket.data.userId`.
3. Une el socket a la sala `user:ID_USUARIO`.
4. Programa la desconexión para cuando venza el token.

Eventos:

| Evento | Dirección | Descripción |
|---|---|---|
| `message:send` | Cliente → servidor | Envía `{ conversationId, content }`. Acepta callback de confirmación. |
| `message:new` | Servidor → clientes | Entrega el mensaje persistido a todos los participantes conectados. |
| `connect_error` | Servidor → cliente | Token ausente, inválido, expirado o usuario inexistente. |

Ejemplo de envío con confirmación:

```javascript
socket.timeout(5000).emit(
  "message:send",
  { conversationId, content: "Hola" },
  (error, result) => {
    if (error) {
      console.log("Sin confirmación. Revisa el historial antes de reenviar");
      return;
    }
    if (!result.ok) {
      console.log(result.error);
    }
  },
);
```

El emisor también recibe `message:new`. El callback y el evento pueden representar el mismo mensaje, por lo que el cliente debe deduplicar por `id`.

## Cliente de terminal

El cliente permite probar el backend sin interfaz gráfica. Requiere el servidor iniciado, un token vigente y el ID de una conversación.

Terminal 1 — servidor:

```bash
bun run dev
```

Terminal 2 — Junior:

```bash
bun run test:chat "TOKEN_JUNIOR" "ID_CONVERSACION"
```

Terminal 3 — Ana:

```bash
bun run test:chat "TOKEN_ANA" "ID_CONVERSACION"
```

Ambos clientes deben mostrar:

```text
Conectado. Escribe un mensaje
```

Escribe un mensaje y presiona Enter. El cliente muestra los mensajes de la conversación y evita imprimir dos veces el mismo `id` cuando coinciden el callback y `message:new`.

Si el servidor no está en `http://localhost:3000`, indica la URL:

```bash
CHAT_SERVER_URL=http://localhost:3001 bun run test:chat "TOKEN" "ID_CONVERSACION"
```

En PowerShell:

```powershell
$env:CHAT_SERVER_URL="http://localhost:3001"; bun run test:chat "TOKEN" "ID_CONVERSACION"
```

## Prueba manual de los pasos 25–28

1. Inicia PostgreSQL y el servidor:

   ```bash
   docker compose up -d
   bun run db:migrate
   bun run db:generate
   bun run dev
   ```

2. Registra o inicia sesión con dos usuarios que compartan una conversación. Puedes usar la colección de Postman incluida en `postman/chat-backend.postman_collection.json` o peticiones equivalentes.

3. Crea una conversación con Junior como creador y Ana como participante. Conserva:
   - `TOKEN_JUNIOR`
   - `TOKEN_ANA`
   - `ID_CONVERSACION`

4. Abre dos terminales y ejecuta el cliente con cada token:

   ```bash
   bun run test:chat "TOKEN_JUNIOR" "ID_CONVERSACION"
   bun run test:chat "TOKEN_ANA" "ID_CONVERSACION"
   ```

5. Envía **al menos tres mensajes desde Junior** y **tres desde Ana**. Comprueba que ambos ven los seis mensajes y que ninguno aparece duplicado.

6. Desconecta a Ana con `Ctrl+C`. Desde Junior envía un mensaje más. Vuelve a iniciar el cliente de Ana con el mismo token y conversación. El mensaje enviado durante la desconexión no se recupera por socket; consúltalo con el historial REST:

   ```bash
   curl "http://localhost:3000/api/conversations/$ID_CONVERSACION/messages?limit=30" \
     -H "Authorization: Bearer $TOKEN_ANA"
   ```

7. Mantén el cliente de Ana conectado y envía un mensaje mediante Postman o `curl` con el token de Junior. Ana debe mostrar `message:new` sin reiniciar el cliente.

8. Comprueba en el historial que cada mensaje aparece una sola vez. El contador de mensajes de la conversación debe aumentar exactamente en uno por envío.

9. Repite la prueba con un tercer usuario que **no** pertenezca a la conversación: debe recibir `403` en REST y un error controlado en `message:send`, sin inserción y sin evento.

## Pruebas y evidencia

La matriz completa, los resultados observados, las limitaciones y las instrucciones de reproducción están en [`INFORME-PRUEBAS.md`](INFORME-PRUEBAS.md).

Resumen de la verificación realizada:

- Autenticación, permisos, persistencia, paginación y mensajes en tiempo real verificados con PostgreSQL real.
- 86 comprobaciones de integración de la Etapa 6 superadas.
- 84 comprobaciones automatizadas de la Etapa 7 superadas, sin fallos: dos clientes de terminal reales, seis mensajes bidireccionales, desconexión y reconexión, recuperación por historial REST, envío REST con `message:new` y deduplicación por `id`.
- Arranque real con `bun src/server.js` y `/api/health` verificado tras reiniciar el backend.
- Pendientes: demostración interactiva en dos terminales y ejecución de la colección en la interfaz de Postman. Las instrucciones están en `INFORME-PRUEBAS.md`.

## Seguridad

- Contraseñas almacenadas con bcrypt; nunca se devuelven en las respuestas.
- JWT HS256 con `sub` igual al ID del usuario y expiración de 8 horas.
- REST exige `Authorization: Bearer TOKEN`.
- Socket.IO autentica en la conexión y comprueba la expiración.
- `senderId` se obtiene de la identidad autenticada, no del cuerpo.
- `requireMembership` protege lectura y escritura.
- Los eventos se envían solo a las salas `user:ID` de los participantes.
- Los errores 5xx no revelan detalles internos.
- `.env` no se versiona; `.env.example` solo contiene marcadores.

## Solución de problemas

| Situación | Revisión |
|---|---|
| PostgreSQL no responde | `docker compose ps`, `docker compose logs postgres`, puerto `5433` y `DATABASE_URL`. |
| Prisma Client no disponible | Ejecuta `bun run db:generate`. |
| No existen las tablas | Ejecuta `bun run db:migrate`. |
| 401 en REST | Envía `Authorization: Bearer TOKEN` con un token vigente. |
| Socket no conecta | Usa `socket.io-client` y `auth.token`; un WebSocket nativo no habla el protocolo de Socket.IO. |
| 403 en una conversación | Verifica que el usuario esté en `ConversationMember`. |
| Mensaje guardado sin evento | Revisa `broadcastMessage`, las salas `user:ID` y la conexión del receptor. Consulta el historial. |
| Mensajes duplicados en pantalla | Compara `id` antes de agregar; el callback y `message:new` pueden representar el mismo mensaje. |
| El cambio de código desconecta clientes | `--watch` reinicia el servidor; el cliente de terminal termina al desconectarse. Vuelve a ejecutarlo y consulta el historial. |

## Alcance

Entorno local de aprendizaje con una instancia del backend. La publicación, el escalado entre servidores, los archivos adjuntos y la confirmación de lectura quedan fuera del alcance. No se implementan eventos opcionales como `typing:start` o `typing:stop`.
