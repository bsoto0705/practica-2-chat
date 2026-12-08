import { prisma } from "../config/prisma.js";
import { createMessage } from "../services/message.service.js";
import { verifyToken } from "../utils/jwt.js";
import { uuidSchema } from "../validators/schemas.js";

const SEND_ERROR = "No se pudo enviar el mensaje";

function userRoom(userId) {
  return `user:${userId}`;
}

function readToken(socket) {
  const token = socket.handshake.auth?.token;
  return typeof token === "string" ? token.trim() : "";
}

export async function broadcastMessage(io, message) {
  if (!message?.conversationId) {
    throw new Error("El mensaje no tiene una conversación asociada");
  }

  const members = await prisma.conversationMember.findMany({
    where: { conversationId: message.conversationId },
    select: { userId: true },
  });

  const rooms = members.map((member) => userRoom(member.userId));

  if (rooms.length === 0) {
    return 0;
  }

  io.to(rooms).emit("message:new", message);

  return rooms.length;
}

export function configureChatSocket(io) {
  io.use(async (socket, next) => {
    const token = readToken(socket);

    if (!token) {
      return next(new Error("Token de autenticación requerido"));
    }

    let payload;

    try {
      payload = verifyToken(token);
    } catch {
      return next(new Error("Token inválido o expirado"));
    }

    if (typeof payload.exp !== "number") {
      return next(new Error("Token inválido o expirado"));
    }

    const userId = uuidSchema.safeParse(payload.sub);

    if (!userId.success) {
      return next(new Error("Token inválido o expirado"));
    }

    try {
      const user = await prisma.user.findUnique({
        where: { id: userId.data },
        select: { id: true },
      });

      if (!user) {
        return next(new Error("Usuario no encontrado"));
      }

      socket.data.userId = user.id;
      socket.data.tokenExpiresAt = payload.exp * 1000;
    } catch (error) {
      console.error("Error al autenticar la conexión Socket.IO", error);
      return next(new Error("No se pudo autenticar la conexión"));
    }

    return next();
  });

  io.on("connection", (socket) => {
    socket.join(userRoom(socket.data.userId));

    const remaining = socket.data.tokenExpiresAt - Date.now();

    if (remaining <= 0) {
      socket.disconnect(true);
      return;
    }

    socket.data.expiryTimer = setTimeout(() => {
      socket.disconnect(true);
    }, remaining);

    socket.data.expiryTimer.unref?.();

    socket.on("message:send", async (data, callback) => {
      const reply = typeof callback === "function" ? callback : () => {};

      if (Date.now() >= socket.data.tokenExpiresAt) {
        reply({ ok: false, error: SEND_ERROR });
        socket.disconnect(true);
        return;
      }

      try {
        const message = await createMessage(socket.data.userId, data ?? {});

        // La persistencia ya terminó; un fallo de emisión no invalida el guardado.
        try {
          await broadcastMessage(io, message);
        } catch (error) {
          console.error("Falló la emisión de message:new", error);
        }

        reply({ ok: true, message });
      } catch {
        reply({ ok: false, error: SEND_ERROR });
      }
    });

    socket.on("disconnect", () => {
      if (socket.data.expiryTimer) {
        clearTimeout(socket.data.expiryTimer);
        socket.data.expiryTimer = null;
      }
    });
  });
}
