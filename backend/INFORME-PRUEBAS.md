# Informe de pruebas — Backend

**Ejecución:** 26–28 de octubre de 2026. Capturas de Postman Desktop del 8 de diciembre de 2026.

**Entorno:** Bun, Express 5, Socket.IO 4, Prisma 7 y PostgreSQL 17 en Docker. Se utilizaron dos clientes de terminal, una tercera cuenta ajena y Postman.

## Matriz de pruebas

| Prueba | Resultado esperado | Resultado real | Evidencia |
|---|---|---|---|
| Registro y login | HTTP 201 en registro y 200 en login. | Registro 201 y login 200, sin contraseña en el usuario devuelto. En Postman, un correo válido con contraseña incorrecta devolvió 401 y la consulta autenticada a usuarios devolvió 200. | E1, figuras 4 y 5 |
| Correo duplicado | HTTP 409 sin crear otro usuario. | HTTP 409. El conteo de usuarios se mantuvo. | E1 |
| Token ausente o inválido | HTTP 401 en REST y rechazo en Socket.IO. | REST devolvió 401 en ambos casos. Socket.IO rechazó la conexión sin token o con token inválido. | E1, figura 2 |
| Mensaje vacío | Rechazo sin insertar. | REST devolvió 400. Socket.IO respondió `ok=false`. No hubo registro nuevo ni evento. | E1 |
| Envío bidireccional | Ambos clientes reciben los mensajes. | Junior envió tres mensajes y Ana otros tres. Ambos terminales mostraron los seis una vez. | E2 |
| Envío desde REST | El cliente conectado recibe `message:new`. | Postman devolvió 201. El cliente de terminal de Prueba Dos, conectado antes del POST, imprimió el mismo mensaje. Ambas sesiones del navegador lo recibieron en vivo. La auditoría anterior verificó una sola inserción por envío. | E2, figura 6 y salida del cliente |
| Usuario ajeno | HTTP 403 en REST, rechazo por evento y sin inserción. | GET y POST devolvieron 403. El evento de envío fue rechazado y no se insertó ni difundió el intento. | E1, figura 3 |
| Persistencia | El historial conserva los mensajes tras reiniciar el backend. | El historial conservó el primer mensaje de Junior y el envío REST después del reinicio. | E3 |
| Paginación | Con `limit=2`, se recupera la página anterior sin repetir IDs. | Se obtuvieron ocho mensajes en cuatro páginas de dos, con ocho IDs únicos. La última página no devolvió un cursor de continuación. | E3 |
| Desconexión | El mensaje pendiente aparece en el historial REST. | Ana quedó desconectada durante el envío. Al volver, el historial recuperó el mensaje con HTTP 200 y se verificó una sola inserción. | E2 |

## Referencias al registro de ejecución

- **E1. REST y permisos.** Registro 201 y login 200. Duplicado 409 con el conteo de usuarios estable. REST sin JWT y con JWT inválido devolvió 401. Socket.IO rechazó ambas conexiones. Un mensaje vacío devolvió 400 en REST y `ok=false` por socket. La cuenta ajena recibió 403 en GET y POST, y su envío por socket no insertó ni emitió el mensaje.
- **E2. Dos terminales y recuperación.** Ambos clientes conectaron, enviaron tres mensajes y mostraron los seis una sola vez. El historial devolvió HTTP 200 para el mensaje enviado durante la desconexión. El envío REST devolvió 201 y generó `message:new` para ambos clientes con una sola inserción.
- **E3. Persistencia y paginación.** Tras reiniciar, el servidor respondió al chequeo de salud y devolvió en el historial los mensajes previos. La consulta con `limit=2` devolvió cuatro páginas, ocho IDs únicos y ningún cursor al final.

El registro automatizado de octubre reportó 84 de 84 comprobaciones aprobadas. La colección reportó 17 de 17 aserciones en Postman Desktop en esa auditoría. Las figuras documentan solicitudes observadas en Postman Desktop el 8 de diciembre.

## Respuestas de análisis

1. **¿Qué operaciones resolviste con REST y cuáles con Socket.IO?** REST gestiona registro, login, usuarios, creación y consulta de conversaciones, historial y un endpoint de envío. Socket.IO autentica la conexión, acepta `message:send` y entrega `message:new` a los participantes.
2. **¿Por qué se guarda el mensaje antes de emitir el evento?** El receptor obtiene un mensaje persistido, con un ID asignado y recuperable después desde el historial.
3. **¿Por qué senderId debe obtenerse del JWT y no del cuerpo?** El servidor toma el autor de la identidad autenticada. Así, el cliente no puede indicar el ID de otra persona para publicar en su nombre.
4. **¿Qué impide que un tercer usuario lea una conversación ajena?** El servidor valida el JWT y comprueba la pertenencia del usuario en `ConversationMember` antes de devolver mensajes. Si no es miembro, responde con HTTP 403.
5. **¿Qué ocurre si el mensaje se guarda, pero el emisor no recibe la confirmación?** El mensaje sigue en PostgreSQL. El emisor puede consultar el historial antes de decidir si vuelve a enviar, porque un reintento podría crear un duplicado.
6. **¿Cómo se recuperan los mensajes recibidos durante una desconexión?** Al volver a conectarse se consulta el historial REST de la conversación y se combinan los mensajes por ID con el estado local.

## Demostración al docente

Con ambos clientes abiertos, enviar un mensaje, desconectar al receptor y mostrar cómo lo recupera por REST. Después enviar desde Postman y observar `message:new` en el receptor conectado. El servidor autentica al emisor, comprueba la membresía, guarda en PostgreSQL y emite el evento a las salas de los participantes. La exposición presencial queda a cargo del estudiante.
