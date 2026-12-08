# Informe de pruebas — Frontend

**Fecha:** 8 de diciembre de 2026.

**Entorno:** Chat en React y Vite, API en Bun y Express, Socket.IO y PostgreSQL 17. Se usaron dos sesiones de navegador con cuentas de prueba y una tercera cuenta ajena.

## Matriz de pruebas

| Prueba | Resultado esperado | Resultado real y evidencia |
|---|---|---|
| Registro y sesión | Cada ventana muestra el usuario correcto. | Ambas cuentas se registraron y mostraron su nombre en sesiones separadas. La primera también salió y volvió a iniciar sesión. Figura 1. |
| Envío bidireccional | Ambos reciben cada mensaje una sola vez sin recargar. | Las dos sesiones enviaron y recibieron los mensajes en vivo. Cada texto apareció una vez en ambas. Figura 1. |
| Persistencia | El historial sigue disponible tras recargar y reabrir el chat. | Se recargó la primera sesión, se conservó el acceso y el historial devolvió los dos mensajes previos. Figura 2. |
| Reconexión | El destinatario recupera por REST un mensaje enviado durante su ausencia. | Se cerró la primera sesión, la segunda envió un mensaje y, al volver a iniciar sesión y abrir el chat, el historial lo recuperó. Figura 2. |
| Acceso ajeno | GET y POST devuelven 403 sin guardar el mensaje. | Ambos respondieron 403. La comprobación final mostró cuatro mensajes antes y después de los intentos. Figura 3. |
| Diseño adaptable | Los paneles se apilan a ancho de teléfono y los controles siguen visibles. | En el navegador, con un marco de 390 px y 375 px útiles, ambos paneles se apilaron, Enviar siguió visible y el documento no tuvo desplazamiento horizontal. Figura 4. |
| Entrada vacía | Enviar permanece desactivado con solo espacios. | El botón siguió desactivado con el campo vacío y con tres espacios. Observación directa en el navegador. |
| Cruce REST y socket | La otra sesión recibe sin recargar un mensaje enviado por REST. | El POST autorizado devolvió 201 y la otra sesión recibió el mensaje en vivo. El historial lo conserva. Figuras 1 y 2. |

**Compilación:** `bun --bun run build` terminó correctamente con Vite.

## Demostración breve

REST se usa para autenticarse, listar usuarios, crear y consultar conversaciones y recuperar el historial. Socket.IO envía `message:send` y distribuye `message:new` a los participantes conectados. El cliente combina historial, evento y confirmación por ID de mensaje. Así, cada envío aparece una sola vez aunque llegue por dos vías.

El componente `Chat` mantiene la conversación elegida, el historial y el borrador. Pasa los datos y las funciones mediante props. `ConversationSidebar` muestra la lista y comunica la selección, `MessageList` muestra los mensajes, `MessageComposer` recibe el borrador y llama a la función de envío, y `ConnectionBadge` refleja el estado de conexión.
