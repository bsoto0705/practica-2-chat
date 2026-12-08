import { createServer } from "node:http";
import { Server } from "socket.io";
import app from "./app.js";
import { env } from "./config/env.js";
import { prisma } from "./config/prisma.js";
import { configureChatSocket } from "./sockets/chat.socket.js";

export function createChatServer() {
  const httpServer = createServer(app);

  const io = new Server(httpServer, {
    cors: { origin: env.CLIENT_ORIGIN },
    maxHttpBufferSize: 100_000,
  });

  app.set("io", io);
  configureChatSocket(io);

  return { httpServer, io };
}

export async function startServer() {
  await prisma.$connect();
  // Prisma's PostgreSQL adapter can establish its pool lazily. Run a query so
  // startup does not report success while the database is actually unavailable.
  await prisma.$queryRaw`SELECT 1`;

  const { httpServer, io } = createChatServer();

  await new Promise((resolve, reject) => {
    const onError = (error) => {
      httpServer.off("error", onError);
      reject(error);
    };

    httpServer.once("error", onError);
    httpServer.listen(env.PORT, () => {
      httpServer.off("error", onError);
      resolve();
    });
  });

  console.log(`Servidor iniciado en http://localhost:${env.PORT}`);

  return { httpServer, io };
}

if (import.meta.main) {
  try {
    await startServer();
  } catch (error) {
    console.error(
      `No se pudo iniciar el servidor. Comprueba PostgreSQL y DATABASE_URL${error?.code ? ` (${error.code})` : ""}.`,
    );
    await prisma.$disconnect();
    process.exitCode = 1;
  }
}
