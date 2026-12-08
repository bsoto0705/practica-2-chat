import { conversationSchema } from "../validators/schemas.js";
import {
  createConversation,
  listConversations,
} from "../services/conversation.service.js";
import {
  createMessage,
  listMessages,
} from "../services/message.service.js";
import { broadcastMessage } from "../sockets/chat.socket.js";

export async function create(req, res, next) {
  try {
    const data = conversationSchema.parse(req.body ?? {});
    const conversation = await createConversation(req.userId, data);
    res.status(201).json({ conversation });
  } catch (error) {
    next(error);
  }
}

export async function list(req, res, next) {
  try {
    const conversations = await listConversations(req.userId);
    res.json({ conversations });
  } catch (error) {
    next(error);
  }
}

export async function sendMessage(req, res, next) {
  try {
    const message = await createMessage(req.userId, {
      conversationId: req.params.id,
      content: req.body?.content,
    });

    const io = req.app.get("io");

    if (io) {
      // El mensaje ya está persistido; la emisión es independiente del guardado.
      try {
        await broadcastMessage(io, message);
      } catch (error) {
        console.error("Falló la emisión de message:new", error);
      }
    }

    res.status(201).json({ message });
  } catch (error) {
    next(error);
  }
}

export async function history(req, res, next) {
  try {
    const result = await listMessages(req.userId, req.params.id, req.query);
    res.json(result);
  } catch (error) {
    next(error);
  }
}
