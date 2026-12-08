# Informe de pruebas — Frontend del chat

**Fecha:** 2026-12-08

**Alcance:** pruebas manuales del cliente React en el navegador integrado contra el backend y PostgreSQL locales.

## Entorno observado

- PostgreSQL 17 en Docker, contenedor saludable en `localhost:5433`.
- Backend Bun, Express 5, Prisma 7 y Socket.IO en `http://localhost:3000`.
- Frontend Vite en `http://localhost:5173`.
- Prisma indicó que el esquema estaba al día antes de iniciar las pruebas.

Se usaron tres cuentas nuevas de prueba y una conversación privada entre dos de ellas. No se incluyeron contraseñas ni tokens. La cuenta ajena intentó leer y escribir en esa conversación sin pertenecer a ella.

## Matriz de pruebas

| Prueba | Resultado observado | Estado |
|---|---|---|
| Registro y conexión | Se registraron tres cuentas desde la interfaz; las dos sesiones del chat mostraron «Chat conectado». | Superada |
| Lista y creación de conversación | La primera sesión creó la conversación; la segunda actualizó la lista, la encontró y la abrió. | Superada |
| Mensajería bidireccional | Ambas sesiones enviaron un mensaje por Socket.IO. Cada participante vio los dos mensajes en vivo, una sola vez. | Superada |
| Persistencia tras recarga | Se recargó la primera pestaña y la sesión se mantuvo activa. Al abrir el chat, el historial recuperó los dos mensajes desde el backend. | Superada |
| Mensaje durante ausencia | Se cerró la sesión de la primera cuenta; la segunda envió un mensaje y, al iniciar sesión de nuevo, la primera lo encontró en el historial. | Superada |
| Autorización de usuario ajeno | Con una tercera cuenta, `GET /messages` y `POST /messages` respondieron HTTP 403 («No perteneces a esta conversación»). Conteo de mensajes: 2 antes y 2 después de esos intentos. | Superada |
| Envío REST y evento Socket.IO | Un `POST /messages` autorizado respondió HTTP 201 y la otra sesión recibió `message:new` sin recargar. | Superada |
| Entrada vacía o espacios | El botón Enviar permaneció deshabilitado con el campo vacío y con solo espacios. | Superada |
| Diseño adaptable a móvil | El navegador integrado no aplicó el ancho de 390 px solicitado; su viewport siguió en 941 px. No se pudo comprobar visualmente el apilado en móvil. | No verificada |
| Compilación | `bun --bun run build` había compilado correctamente el frontend (Vite 8.3.8, 53 módulos). | Superada |

## Evidencia visual

El anexo del PDF contiene las vistas de ambos participantes con el historial recuperado y una captura de las respuestas de la API. En la verificación adicional del 8 de diciembre, el historial ya contenía cuatro mensajes y conservó los mismos cuatro después de que la cuenta ajena recibiera HTTP 403 en GET y POST. Las capturas omiten las credenciales y los encabezados de autorización.

## Demostración

REST gestiona el acceso, las conversaciones y la consulta del historial. Socket.IO entrega los mensajes en vivo. El cliente combina el historial, los eventos y las confirmaciones por ID de mensaje para evitar duplicados.

## Datos creados para la prueba

Las tres cuentas de prueba, la conversación y cuatro mensajes permanecen en la base local para que se pueda revisar el resultado. Los intentos ajenos de GET y POST no insertaron mensajes.
