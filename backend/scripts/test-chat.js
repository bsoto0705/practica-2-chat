import { createInterface } from "node:readline";
import { io } from "socket.io-client";

const [token, conversationId] = process.argv.slice(2);

if (!token || !conversationId) {
  console.log("Uso: bun run test:chat TOKEN ID_CONVERSACION");
  process.exit(1);
}

const serverUrl = process.env.CHAT_SERVER_URL ?? "http://localhost:3000";
const socket = io(serverUrl, {
  auth: { token },
  transports: ["websocket"],
  reconnection: false,
});

const terminal = createInterface({
  input: process.stdin,
  output: process.stdout,
});

// El callback de message:send y message:new representan el mismo mensaje.
// Se conserva el id para imprimirlo una sola vez.
const seenMessageIds = new Set();

function printMessage(message) {
  if (!message?.id || seenMessageIds.has(message.id)) {
    return;
  }

  seenMessageIds.add(message.id);
  const sender = message.sender?.name ?? "Desconocido";
  console.log(`${sender}: ${message.content}`);
}

socket.on("connect", () => {
  console.log("Conectado. Escribe un mensaje");
});

socket.on("connect_error", (error) => {
  console.log(`Error de conexión: ${error.message}`);
  terminal.close();
});

socket.on("disconnect", (reason) => {
  console.log("Desconectado", reason);
  terminal.close();
});

socket.on("message:new", (message) => {
  if (message?.conversationId === conversationId) {
    printMessage(message);
  }
});

terminal.on("line", (content) => {
  if (!content.trim()) {
    return;
  }

  if (!socket.connected) {
    console.log("Sin conexión");
    return;
  }

  socket.timeout(5000).emit(
    "message:send",
    { conversationId, content },
    (error, result) => {
      if (error) {
        console.log("Sin confirmación. Revisa el historial antes de reenviar");
        return;
      }

      if (!result?.ok) {
        console.log(result?.error ?? "No se pudo enviar el mensaje");
        return;
      }

      printMessage(result.message);
    },
  );
});

terminal.on("SIGINT", () => terminal.close());
terminal.on("close", () => socket.disconnect());
