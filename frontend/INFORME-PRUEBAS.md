# Informe de pruebas — Frontend

**Fecha:** 8 de diciembre de 2026.

**Entorno:** Chat en React y Vite, API en Bun y Express, Socket.IO y PostgreSQL 17. Se usaron dos sesiones de navegador con cuentas de prueba y una tercera cuenta ajena.

## Matriz de pruebas

| Prueba | Resultado esperado | Resultado real y evidencia |
|---|---|---|
| Registro y sesión | Cada ventana muestra el usuario correcto. | Ambas cuentas se registraron en sesiones separadas. Las dos cerraron sesión y volvieron a iniciar con su propia cuenta. Figuras 1 y 2. |
| Envío bidireccional | Ambos reciben cada mensaje una sola vez sin recargar. | Se comprobó que el texto nuevo estaba ausente antes de cada envío. El receptor lo mostró sin recargar en los dos sentidos y se contó una sola aparición por texto en cada sesión. Figura 1. |
| Persistencia | El historial sigue disponible tras recargar y reabrir el chat. | Se recargaron ambas sesiones y se conservó el acceso. Al reabrir el chat, las dos recuperaron los dos mensajes del primer intercambio de comprobación y el mensaje de Postman, una vez cada uno. Figura 2. |
| Reconexión | El destinatario recupera por REST un mensaje enviado durante su ausencia. | Se cerró la primera sesión, la segunda envió un mensaje y, al volver a iniciar sesión y abrir el chat, el historial lo recuperó. Figura 2. |
| Acceso ajeno | GET y POST devuelven 403 sin guardar el mensaje. | Ambos respondieron 403. La comprobación final mostró cuatro mensajes antes y después de los intentos. Figura 3. |
| Diseño adaptable | Los paneles se apilan a ancho de teléfono y los controles siguen visibles. | En el navegador, con un marco de 390 px y 375 px útiles, ambos paneles se apilaron, Enviar siguió visible y el documento no tuvo desplazamiento horizontal. Figura 4. |
| Entrada vacía | Enviar permanece desactivado con solo espacios. | El botón siguió desactivado con el campo vacío y con tres espacios. Observación directa en el navegador. |
| Cruce REST y socket | La otra sesión recibe sin recargar un mensaje enviado desde Postman. | Postman Desktop devolvió 201. Se verificó el mismo texto en las dos sesiones ya abiertas, una vez y sin recargar. Tras recargar ambas, se recuperó por historial. Figuras 2 y 5. |

**Compilación:** `bun --bun run build` terminó correctamente con Vite.

## Demostración breve

REST se usa para autenticarse, listar usuarios, crear y consultar conversaciones y recuperar el historial. Socket.IO envía `message:send` y distribuye `message:new` a los participantes conectados. El cliente combina historial, evento y confirmación por ID de mensaje. Así, cada envío aparece una sola vez aunque llegue por dos vías.

El componente `Chat` mantiene la conversación elegida, el historial y el borrador. Pasa los datos y las funciones mediante props. `ConversationSidebar` muestra la lista y comunica la selección, `MessageList` muestra los mensajes, `MessageComposer` recibe el borrador y llama a la función de envío, y `ConnectionBadge` refleja el estado de conexión.
