# Informe de pruebas — Etapa 7

**Fecha de ejecución:** 2026-10-26
**Alcance:** pasos 25–28 de `AYUDA-PROYECTO.md`: cliente de terminal, dos clientes, intercambio, desconexión/reconexión, recuperación por REST y envío desde REST.
**Entorno:** Windows + PowerShell, Bun 1.4.3, Express 5.3.0, Socket.IO 4.8.4, Prisma 7.10.0, PostgreSQL 17 en el contenedor `backend-postgres-1` (puerto 5433, estado `healthy`).
**Resultado global:** **84/84 comprobaciones automatizadas superadas, 0 fallos, código de salida 0 y stderr vacío**. La colección se ejecutó también en Postman Desktop con **17/17 aserciones superadas**. Solo queda la demostración presencial al docente, que no puede realizarse desde esta auditoría.

> **Actualización de auditoría (2026-10-28):** se verificaron REST, Socket.IO y dos procesos reales de `scripts/test-chat.js`. La colección pasó con Newman (16 solicitudes, 17 aserciones) y se importó y ejecutó en Postman Desktop (17/17 comprobaciones, 0 fallos). Al terminar, se retiraron de Postman las variables temporales, las credenciales y los JWT de Local Vault; también se borraron los dos usuarios y las conversaciones creadas exclusivamente para esta ejecución. La demostración presencial al docente queda pendiente.

> No se incluyen tokens, contraseñas ni secretos en este informe. Los valores sensibles se indican como marcadores.

## 1. Metodología

Se usó un arnés auxiliar temporal, fuera del repositorio, que:

1. Importó `createChatServer()` y levantó el servidor real en un puerto efímero.
2. Ejecutó peticiones HTTP reales con `fetch` contra Express.
3. Consultó Prisma directamente para comprobar cuántos registros se insertaron.
4. Abrió sockets reales con `socket.io-client`.
5. Lanzó **dos procesos reales** de `scripts/test-chat.js` con `Bun.spawn`, stdin/stdout por tubería y `CHAT_SERVER_URL` apuntando al servidor de prueba.
6. Cerró el servidor principal y arrancó un proceso hijo con `bun src/server.js` en otro puerto para verificar persistencia.

No se usaron mocks de base de datos ni de Socket.IO. La conversación de prueba se creó con usuarios existentes y los datos de prueba se dejaron en la base, igual que en las etapas anteriores.

La corrida final se ejecutó después de los cambios de documentación y configuración, con este resultado:

```text
TOTAL=84 PASS=84 FAIL=0
EXIT=0
stderr_bytes=0
```

## 2. Matriz de resultados

| ID | Prueba | Resultado esperado | Resultado observado | Estado | Evidencia |
|---|---|---|---|---|---|
| E7-01 | Inicio del servidor y health | El servidor comparte HTTP y Socket.IO; `/api/health` responde 200 con base conectada. | `200`, `database: "connected"`; servidor real `bun src/server.js` reiniciado en puerto efímero y health correcto. | Superada | `Health 200 con base conectada :: status=200`; `Servidor reiniciado responde health` |
| E7-02 | Registro y login | Registro `201` con usuario público y token; login `200`. | Registro `201`, sin campo `password`, token presente; login `200`; exactamente un usuario nuevo (5→6). Registro inválido `400` sin insertar; contraseña incorrecta y usuario inexistente `401`. | Superada | `Registro 201`, `Login 200`, `Registro crea exactamente un usuario :: users=6`, `Registro inválido 400` |
| E7-03 | Correo duplicado | `409` sin crear otro usuario. | `409`; el conteo de usuarios no cambió. | Superada | `Correo duplicado 409`; `Correo duplicado no crea usuario :: users=6` |
| E7-04 | Token ausente, inválido o expirado | REST `401`; Socket.IO rechaza la conexión. | REST sin token, con token inválido y con token expirado: `401`. Socket sin token: `Token de autenticación requerido`; socket con token inválido: `Token inválido o expirado`. | Superada | `REST sin token 401`, `REST con token inválido 401`, `REST con token expirado 401`, `Socket sin token rechazado`, `Socket con token inválido rechazado` |
| E7-05 | Mensaje vacío | Rechazo sin insertar ni emitir. | REST `400`; socket `ok=false` con `No se pudo enviar el mensaje`; sin eventos `message:new`; conteo de mensajes sin cambios. | Superada | `REST mensaje vacío 400`, `Socket mensaje vacío rechazado :: ok=false`, `Socket mensaje vacío no emite`, `... no inserta :: count=0` |
| E7-06 | Servidor y dos clientes autenticados | Dos clientes de terminal conectados a la vez. | Dos procesos reales mostraron `Conectado. Escribe un mensaje`; el servidor registró un socket por usuario. | Superada | `Dos clientes de terminal conectados`; `Sockets de API cerrados antes de las terminales` |
| E7-07 | Envío bidireccional (3 + 3) | Al menos tres mensajes de cada usuario, visibles en ambos clientes. | Junior envió 3 y Ana 3; los 6 mensajes aparecieron exactamente una vez en ambos clientes. | Superada | `Junior entregó tres mensajes`, `Ana entregó tres mensajes`; comprobaciones `Sin duplicados ... veces=1` |
| E7-08 | Deduplicación callback/evento | El emisor no imprime dos veces el mismo mensaje cuando recibe callback y `message:new`. | El servidor entrega el mensaje al emisor por callback y por la sala `user:ID`; `scripts/test-chat.js` deduplica por `id`; cada texto apareció una sola vez. | Superada | Las 12 comprobaciones `Sin duplicados de Junior/Ana ... :: veces=1` |
| E7-09 | Almacenamiento único por envío | Cada mensaje se guarda una sola vez. | Prisma devolvió `count=1` para cada uno de los 6 mensajes, para el mensaje de la desconexión y para el mensaje REST. | Superada | `Persistencia única: ... :: count=1`; `Mensaje de la desconexión persistido una vez :: count=1`; `Mensaje REST persistido una vez :: count=1` |
| E7-10 | Desconexión y recuperación por historial | Ana desconectada no recibe el mensaje en vivo; el historial REST lo recupera. | Ana se desconectó; el mensaje enviado durante la desconexión no apareció en su cliente; `GET .../messages?limit=100` respondió `200` y lo incluyó; quedó guardado una vez. | Superada | `Ana desconectada no recibe el mensaje en vivo`; `Historial REST recupera el mensaje de la desconexión :: status=200`; `... persistido una vez :: count=1` |
| E7-11 | Reconexión | Ana vuelve a conectar; los eventos perdidos no se recuperan por socket. | Un nuevo proceso de Ana conectó correctamente y **no** recibió el mensaje perdido por socket; la recuperación es por REST, como indica el alcance. | Superada | `Ana reconectada con un nuevo cliente`; `La reconexión no recupera eventos perdidos por socket` |
| E7-12 | Envío desde REST con cliente conectado | El mensaje se persiste y ambos clientes reciben `message:new` sin reiniciar. | `POST` REST `201`; Junior y Ana mostraron el mensaje exactamente una vez; Prisma `count=1`. | Superada | `Envío REST con cliente conectado 201 :: status=201`; `REST emite message:new a Junior`; `... a Ana`; `... persistido una vez :: count=1` |
| E7-13 | Usuario ajeno | REST `403`; socket rechazado; sin inserción ni emisión. | `GET` y `POST` REST del tercer usuario: `403`; `message:send` respondió `ok=false`; nadie recibió `message:new`; conteo sin cambios. | Superada | `REST usuario ajeno 403`, `REST envío ajeno 403`, `Socket usuario ajeno rechazado`, `Usuario ajeno no recibe emisiones`, `... no inserta :: count=0` |
| E7-14 | Persistencia tras reiniciar | El historial conserva los mensajes después de reiniciar el backend. | Se cerró el servidor principal y se arrancó `bun src/server.js` en otro puerto; health correcto; el historial incluyó el primer mensaje de Junior y el mensaje REST; stderr vacío. | Superada | `Servidor principal detenido para probar persistencia`; `Persistencia tras reiniciar el backend :: status=200`; `Persistencia del mensaje enviado por REST tras reinicio` |
| E7-15 | Paginación | Con `limit=2` se recupera el historial sin repetir IDs y sin cursor final. | 8 mensajes, 4 páginas de tamaño 2, orden cronológico, 8 IDs únicos, última página sin `nextCursor`. | Superada | `Paginación recupera todos los mensajes :: ids=8 db=8`; `Paginación sin IDs repetidos :: únicos=8`; `Páginas intermedias de tamaño 2 :: sizes=2,2,2,2`; `Paginación termina sin nextCursor` |
| E7-16 | Cliente de terminal: uso y token inválido | Sin argumentos muestra el uso y sale con código 1; con token inválido muestra el error y termina. | `bun scripts/test-chat.js` y `bun run test:chat` mostraron `Uso: bun run test:chat TOKEN ID_CONVERSACION` y salieron con código 1. Token inválido: `Error de conexión: Token inválido o expirado`, sin stderr; el proceso terminó con código 0. | Superada | `test-chat sin argumentos sale con código 1`; `bun run test:chat ...`; `Cliente de terminal rechaza token inválido y termina :: exit=0` |
| E7-17 | Envío desde Postman (UI) | La colección permite reproducir el envío y Ana recibe `message:new`. | Newman: 16 solicitudes y 17 aserciones; Postman Desktop: 17 comprobaciones, 0 fallos. El cliente conectado recibió el envío REST en la prueba E7-12. | **Superada** | Newman y Runner de Postman Desktop, 2026-10-28; E7-12 |
| E7-18 | Demostración interactiva en dos terminales | Dos personas escriben en terminales reales, desconectan y reconectan a Ana. | Dos procesos reales de `scripts/test-chat.js` intercambiaron seis mensajes sin duplicados. Se comprobó desconexión, recuperación por historial, reconexión y evento REST en vivo. Falta la demostración presencial al docente. | **Automatizada superada; demostración pendiente** | Auditoría E2E 2026-10-28; instrucciones en la sección 7.1 |

## 3. Evidencia de la corrida final

Salida seleccionada (la corrida completa terminó con `TOTAL=84 PASS=84 FAIL=0`):

```text
PASS - Health 200 con base conectada :: status=200
PASS - Registro 201 :: status=201
PASS - Registro crea exactamente un usuario :: users=6
PASS - Correo duplicado 409 :: status=409
PASS - Correo duplicado no crea usuario :: users=6
PASS - REST sin token 401 :: status=401
PASS - REST con token inválido 401 :: status=401
PASS - REST con token expirado 401 :: status=401
PASS - Socket sin token rechazado :: Token de autenticación requerido
PASS - Socket con token inválido rechazado :: Token inválido o expirado
PASS - REST mensaje vacío 400 :: status=400
PASS - REST mensaje vacío no inserta :: count=0
PASS - Socket mensaje vacío rechazado :: ok=false
PASS - Socket mensaje vacío no emite
PASS - REST usuario ajeno 403 :: status=403
PASS - REST envío ajeno 403 :: status=403
PASS - Socket usuario ajeno rechazado :: ok=false
PASS - Usuario ajeno no recibe emisiones
PASS - Usuario ajeno no inserta :: count=0
PASS - Dos clientes de terminal conectados
PASS - Junior entregó tres mensajes
PASS - Ana entregó tres mensajes
PASS - Sin duplicados de Junior en su cliente: j7-junior-uno :: veces=1
PASS - Sin duplicados de Junior en Ana: j7-junior-uno :: veces=1
PASS - Persistencia única: j7-junior-uno :: count=1
PASS - Persistencia única: j7-ana-tres :: count=1
PASS - Ana desconectada no recibe el mensaje en vivo
PASS - Historial REST recupera el mensaje de la desconexión :: status=200
PASS - Mensaje de la desconexión persistido una vez :: count=1
PASS - Ana reconectada con un nuevo cliente
PASS - La reconexión no recupera eventos perdidos por socket
PASS - Envío REST con cliente conectado 201 :: status=201
PASS - REST emite message:new a Junior
PASS - REST emite message:new a Ana
PASS - Mensaje REST persistido una vez :: count=1
PASS - test-chat sin argumentos sale con código 1 :: exit=1
PASS - bun run test:chat sin argumentos sale con código 1 :: exit=1
PASS - Cliente de terminal rechaza token inválido y termina :: exit=0
PASS - Paginación recupera todos los mensajes :: ids=8 db=8
PASS - Paginación sin IDs repetidos :: únicos=8
PASS - Paginación con limit=2 usa varias páginas :: pages=4
PASS - Paginación termina sin nextCursor
PASS - Páginas intermedias de tamaño 2 :: sizes=2,2,2,2
PASS - Servidor principal detenido para probar persistencia
PASS - Servidor reiniciado responde health
PASS - Persistencia tras reiniciar el backend :: status=200
PASS - Persistencia del mensaje enviado por REST tras reinicio
PASS - Servidor reiniciado sin errores en stderr

TOTAL=84 PASS=84 FAIL=0
```

Comprobaciones adicionales del entorno:

```text
Bun 1.4.3
1 migration found in prisma/migrations
Database schema is up to date!
Postman: requests=14 variables=10
backend-postgres-1   Up (healthy)   0.0.0.0:5433->5432/tcp
```

## 4. Correcciones realizadas

No fue necesario modificar el código de producción de `src/`; la implementación de la Etapa 6 ya cumplía el comportamiento. Las correcciones fueron de entrega y de herramientas de prueba:

1. **Cliente de terminal faltante:** se creó `scripts/test-chat.js` con:
   - validación de argumentos y código de salida 1;
   - conexión mediante `auth.token` y `CHAT_SERVER_URL` opcional;
   - filtro por `conversationId`;
   - deduplicación por `id` para el callback de `message:send` y el evento `message:new`;
   - cierre ordenado ante `connect_error`, `disconnect` y `Ctrl+C`.
2. **README desactualizado:** se reemplazó el texto genérico de `bun init` por requisitos, configuración, migraciones, API, eventos, cliente de terminal, prueba manual, seguridad y solución de problemas.
3. **`.env.example` con secreto real:** se sustituyó la contraseña de desarrollo por marcadores y se añadió `POSTGRES_PASSWORD`.
4. **`compose.yaml` con contraseña literal:** ahora toma `${POSTGRES_PASSWORD}` desde `.env`; el `.env` local conserva el valor actual y está ignorado por Git. Se verificó con `docker compose config` y el contenedor siguió `healthy`.
5. **Colección de Postman ausente:** se creó una colección de 16 peticiones con variables vacías, scripts de prueba y sin credenciales reales. En la auditoría del 2026-10-28 se agregaron dos envíos previos para que la paginación funcione con una conversación recién creada.
6. **Arnés de verificación:** se corrigieron dos defectos del propio arnés (una variable de paginación no se reiniciaba y `restContent` estaba fuera de alcance). Eran fallos de la herramienta de prueba, no del backend; tras corregirlos, la corrida pasó 84/84.

## 5. Archivos modificados o creados

| Archivo | Cambio |
|---|---|
| `backend/scripts/test-chat.js` | Creado: cliente de terminal con deduplicación y cierre ordenado. |
| `backend/README.md` | Reescrito: requisitos, configuración, API, sockets, pruebas manuales y seguridad. |
| `backend/.env.example` | Reescrito con marcadores; añadida `POSTGRES_PASSWORD`. |
| `backend/compose.yaml` | Contraseña externalizada a `${POSTGRES_PASSWORD}`. |
| `backend/postman/chat-backend.postman_collection.json` | Creado y actualizado: 16 peticiones, sin secretos. |
| `backend/INFORME-PRUEBAS.md` | Creado: este informe. |
| `backend/.env` | Añadida `POSTGRES_PASSWORD` local; **no se entrega** (ignorado por Git). |

No se modificaron `backend/src/**`, `backend/prisma/schema.prisma` ni la migración.

## 6. Prueba pendiente

La siguiente actividad no se puede certificar desde la auditoría y debe realizarse presencialmente:

1. **Demostración al docente** de los pasos 26–28, explicando el recorrido del mensaje desde el cliente hasta PostgreSQL y los receptores. El mismo flujo técnico pasó con dos procesos reales del cliente; el envío REST con receptor conectado está cubierto en E7-12 y la colección se ejecutó visualmente en Postman Desktop.

Los resultados automatizados y la corrida de Postman verifican el comportamiento técnico; no sustituyen la exposición presencial solicitada por la guía.

## 7. Instrucciones para las pruebas manuales

### 7.1. Dos terminales, desconexión y reconexión

Requisitos: PostgreSQL y el servidor iniciados, y dos usuarios que compartan una conversación. No guardes tokens en el repositorio.

1. Prepara el entorno:

   ```powershell
   cd backend
   docker compose up -d
   bun run db:migrate
   bun run db:generate
   bun run dev
   ```

2. En otra terminal, obtén los tokens y el ID de la conversación. Sustituye los marcadores por datos locales:

   ```powershell
   $login1 = Invoke-RestMethod -Method Post -Uri "http://localhost:3000/api/auth/login" `
     -ContentType "application/json" `
     -Body (@{ email = "CORREO_USUARIO_1"; password = "CLAVE_LOCAL_1" } | ConvertTo-Json)

   $login2 = Invoke-RestMethod -Method Post -Uri "http://localhost:3000/api/auth/login" `
     -ContentType "application/json" `
     -Body (@{ email = "CORREO_USUARIO_2"; password = "CLAVE_LOCAL_2" } | ConvertTo-Json)

   $token1 = $login1.token
   $token2 = $login2.token

   $conv = Invoke-RestMethod -Method Post -Uri "http://localhost:3000/api/conversations" `
     -Headers @{ Authorization = "Bearer $token1" } `
     -ContentType "application/json" `
     -Body (@{ title = "Prueba manual Etapa 7"; memberIds = @($login2.user.id) } | ConvertTo-Json)

   $conversationId = $conv.conversation.id
   $conversationId
   ```

3. Abre dos terminales adicionales y ejecuta un cliente en cada una:

   ```powershell
   bun run test:chat "$token1" "$conversationId"
   ```

   ```powershell
   bun run test:chat "$token2" "$conversationId"
   ```

   Ambas deben mostrar `Conectado. Escribe un mensaje`.

4. Escribe **tres mensajes** en la primera terminal y **tres** en la segunda. Verifica que los seis aparecen una sola vez en ambos clientes.

5. En la segunda terminal pulsa `Ctrl+C`. En la primera envía un mensaje más, por ejemplo `mensaje durante la desconexión`. Comprueba que la segunda terminal no lo muestra.

6. Consulta el historial con el token del usuario desconectado:

   ```powershell
   Invoke-RestMethod -Uri "http://localhost:3000/api/conversations/$conversationId/messages?limit=30" `
     -Headers @{ Authorization = "Bearer $token2" } | ConvertTo-Json -Depth 6
   ```

   El mensaje pendiente debe aparecer una sola vez.

7. Vuelve a ejecutar el cliente del usuario 2 con el mismo token y conversación. No debe recibir por socket el mensaje perdido; la recuperación es por el historial del paso 6.

8. Con el cliente del usuario 2 conectado, envía un mensaje por REST con el token del usuario 1:

   ```powershell
   Invoke-RestMethod -Method Post `
     -Uri "http://localhost:3000/api/conversations/$conversationId/messages" `
     -Headers @{ Authorization = "Bearer $token1" } `
     -ContentType "application/json" `
     -Body (@{ content = "Mensaje REST manual" } | ConvertTo-Json)
   ```

   El cliente del usuario 2 debe mostrar `Usuario 1: Mensaje REST manual` sin reiniciarse.

9. Prueba con un tercer usuario que no pertenezca a la conversación:

   ```powershell
   $login3 = Invoke-RestMethod -Method Post -Uri "http://localhost:3000/api/auth/login" `
     -ContentType "application/json" `
     -Body (@{ email = "CORREO_USUARIO_3"; password = "CLAVE_LOCAL_3" } | ConvertTo-Json)
   $token3 = $login3.token

   try {
     Invoke-RestMethod -Uri "http://localhost:3000/api/conversations/$conversationId/messages" `
       -Headers @{ Authorization = "Bearer $token3" }
   } catch {
     $_.Exception.Response.StatusCode.value__
   }
   ```

   Debe devolver `403`. No debe aparecer ningún mensaje nuevo en los clientes.

10. Registra aquí la fecha y los resultados de la demostración presencial cuando se realice.

### 7.2. Postman

1. Importa `backend/postman/chat-backend.postman_collection.json`.
2. Configura `baseUrl` (por defecto `http://localhost:3000`), `testEmail` y `testPassword` con datos locales. No guardes esos valores en el repositorio.
3. Ejecuta `Login` para guardar `token`.
4. Ejecuta `Listar usuarios` para obtener `otherUserId`.
5. Ejecuta `Crear conversación` para obtener `conversationId`.
6. Mantén conectado al usuario 2 con `bun run test:chat`.
7. Ejecuta `Enviar mensaje desde REST`; el cliente conectado debe mostrar `message:new`.
8. Para `Usuario ajeno`, inicia sesión con un tercer usuario y pega su token en `foreignToken`; la petición debe devolver `403`.
9. Ejecuta `Mensaje vacío`, `Historial página 1`, `Historial página 2` y `Token inválido` para comprobar `400`, `200`, `200` y `401`.

## 8. Estado de la documentación de entrega

| Elemento | Estado | Verificación |
|---|---|---|
| Código, `bun.lock` y migraciones | Completo | `bun.lock` presente; `prisma/migrations/20261027014311_init/` y `migration_lock.toml`; `prisma migrate status`: *Database schema is up to date!* |
| `README.md` | Completo | Requisitos, configuración, migración, API, sockets, cliente de terminal, prueba manual, seguridad y solución de problemas. Ya no contiene referencias a `bun init` ni a `index.ts`. |
| `.env.example` | Completo | Solo marcadores (`CAMBIAR_...`); incluye `PORT`, `POSTGRES_PASSWORD`, `DATABASE_URL`, `JWT_SECRET` y `CLIENT_ORIGIN`. |
| `compose.yaml` | Completo | Sin contraseña literal; usa `${POSTGRES_PASSWORD}` y `.env`. `docker compose config` resuelve correctamente. |
| Colección de Postman | Completa | JSON válido con 16 peticiones; 16 solicitudes y 17 aserciones pasaron con Newman. Runner de Postman Desktop: 17/17 comprobaciones. Credenciales y JWT temporales eliminados al terminar. |
| Informe de pruebas | Completo | Este archivo: matriz, evidencia, correcciones, pendientes, instrucciones y análisis. |
| Secretos en archivos de entrega | Correcto | Sin credenciales reales incrustadas: `.env.example` usa marcadores, la colección versionada no contiene secretos y las variables de la colección importada en Postman quedaron vacías. `compose.yaml` lee la contraseña desde `.env`, ignorado por Git. |
| Demostración manual | Pendiente | Sección 7.1; la secuencia automatizada pasó, falta ejecutarla ante el docente. |
| Postman en interfaz | Completo | Ejecución en Postman Desktop: 17/17 comprobaciones, 0 fallos. Variables, contraseña y secretos temporales retirados después. |

## 9. Respuestas de análisis

### 1. ¿Qué operaciones resolviste con REST y cuáles con Socket.IO?

REST se usa para todo lo que necesita una respuesta request/response y estado duradero: registro, login, listado de usuarios, creación y listado de conversaciones, envío de mensajes y consulta paginada del historial. Socket.IO se usa para la comunicación en tiempo real: autenticación de la conexión, unión a salas `user:ID`, envío de mensajes con confirmación (`message:send`) y entrega del evento `message:new` a los participantes conectados. El envío de mensajes existe en ambos canales y comparte el mismo servicio de persistencia.

### 2. ¿Por qué se guarda el mensaje antes de emitir el evento?

Porque PostgreSQL es la fuente de verdad. Guardar primero garantiza que el `id` y la fecha existan antes de emitir, que el evento no anuncie un mensaje inexistente y que un fallo de emisión no provoque pérdida de datos. En el código, `sendMessage` y `message:send` crean el mensaje y después llaman a `broadcastMessage`; si la emisión falla, se registra el error pero el mensaje queda persistido y puede recuperarse por REST.

### 3. ¿Por qué `senderId` debe obtenerse del JWT y no del cuerpo del mensaje?

Porque el cuerpo es controlado por el cliente y permitiría suplantar a otro usuario. El servidor obtiene la identidad del token verificado (`req.userId` en REST y `socket.data.userId` en Socket.IO) y pasa ese valor a `createMessage`. Así el emisor siempre coincide con la sesión autenticada, aunque el cliente envíe un `senderId` falso.

### 4. ¿Qué impide que un tercer usuario lea una conversación ajena?

La comprobación de pertenencia en `ConversationMember` mediante `requireMembership`/la lógica de `conversation.service.js`. En REST, un usuario que no es miembro recibe `403` tanto al leer el historial como al intentar enviar. En Socket.IO, `createMessage` vuelve a validar la pertenencia antes de insertar; si no pertenece, responde `ok=false` con un error genérico, no inserta y no emite. Además, `broadcastMessage` solo envía a las salas `user:ID` de los miembros reales de la conversación.

### 5. ¿Qué ocurre si el mensaje se guarda, pero el emisor no recibe la confirmación?

El mensaje queda persistido y puede aparecer en el historial, pero el cliente no sabe con certeza si el envío se completó. Si reenvía a ciegas, puede duplicarlo, porque no hay clave de idempotencia ni reintentos automáticos. Por eso `scripts/test-chat.js` muestra un aviso al agotarse el timeout del callback y recomienda revisar el historial antes de reenviar. Esta es una limitación conocida del alcance.

### 6. ¿Cómo recuperarías los mensajes que llegaron durante una desconexión?

Consultando el historial REST de la conversación con el token del usuario, usando `GET /api/conversations/:id/messages` con `limit` y `before` para paginar. El servidor no reproduce automáticamente los eventos perdidos al reconectar; el cliente debe volver a cargar el historial y deduplicar por `id` los mensajes que ya tenía. En la prueba, el mensaje enviado mientras Ana estaba desconectada se recuperó con `limit=100` y no se reemitió por socket.

## 10. Limitaciones y alcance

- No hay recuperación automática de eventos perdidos ni reproducción de historial al reconectar; la recuperación es explícita por REST.
- No hay idempotencia ni reintentos automáticos; un reenvío manual puede duplicar un mensaje.
- La entrega en tiempo real es *best effort*: si la emisión falla después de persistir, el mensaje queda en la base pero puede no llegar a los clientes conectados.
- Una sola instancia del backend; no se prueba escalado horizontal ni adaptadores de Socket.IO.
- Sin adjuntos, confirmación de lectura ni eventos opcionales de escritura (`typing:*`).
- Se conservaron los datos previos de otras etapas. Los dos usuarios de auditoría creados para Postman y sus conversaciones asociadas se eliminaron al finalizar; no se borraron datos ajenos a esta ejecución.

## 11. Conclusión

La Etapa 7 queda verificada técnicamente: dos clientes de terminal intercambiaron tres mensajes cada uno, funcionaron la desconexión y recuperación por historial, el envío REST llegó como `message:new`, y permisos, errores, persistencia y deduplicación respondieron correctamente. Se superaron **84/84 comprobaciones automatizadas**, **16 solicitudes/17 aserciones Newman** y **17/17 comprobaciones en Postman Desktop**. Para cerrar la lista de la guía solo falta la demostración presencial al docente.

## 12. Auditoría adicional de ejecución — 2026-10-28

La verificación se realizó contra PostgreSQL 17 real en `localhost:5433`, con la migración aplicada y el servidor en `localhost:3000`. Se pasó `prisma validate`, `prisma migrate status`, la comprobación de sintaxis de todos los archivos JavaScript y la lectura del JSON de la colección.

| Área | Resultado |
|---|---|
| REST | Health, registro, duplicado `409`, credenciales erróneas `401`, autenticación requerida `401`, conversación, mensaje vacío `400`, usuario ajeno `403`, identidad del emisor y paginación: superado. |
| Socket.IO | ACK, evento al emisor y receptor con el mismo ID, usuario ajeno rechazado y token inválido rechazado: superado. |
| Dos procesos terminales | Seis mensajes (tres por usuario) llegaron una vez a ambos clientes; desconexión y recuperación por historial; reconexión; mensaje REST recibido en vivo: superado. |
| Newman | 16 solicitudes, 17 aserciones, 0 fallos. |
| Limpieza | Se eliminaron usuarios, conversaciones y mensajes temporales usados por estas corridas. |

La primera corrida de Newman encontró que la paginación no tenía cursor porque solo se enviaba un mensaje. Se corrigió la colección añadiendo dos mensajes de preparación antes del historial; Newman y el Runner de Postman Desktop pasaron sin fallos. Al finalizar se retiraron del workspace y Local Vault los valores y tokens temporales y se eliminaron de PostgreSQL únicamente los dos usuarios de auditoría y sus dos conversaciones asociadas. E7-18 sigue pendiente exclusivamente como exposición presencial al docente.
