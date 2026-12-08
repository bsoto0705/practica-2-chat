import { prisma } from "../config/prisma.js";
import { HttpError } from "../utils/http-error.js";
import { publicUserSelect } from "../utils/public-user.js";
import {
  messageSchema,
  paginationSchema,
  uuidSchema,
} from "../validators/schemas.js";
import { requireMembership } from "./conversation.service.js";

const messageSelect = {
  id: true,
  content: true,
  senderId: true,
  conversationId: true,
  createdAt: true,
  sender: { select: publicUserSelect },
};

export async function createMessage(userId, data = {}) {
  const conversationId = uuidSchema.parse(data.conversationId);
  const { content } = messageSchema.parse({ content: data.content });

  await requireMembership(userId, conversationId);

  return prisma.message.create({
    data: {
      content,
      senderId: userId,
      conversationId,
    },
    select: messageSelect,
  });
}

export async function listMessages(userId, conversationId, query = {}) {
  const validConversationId = uuidSchema.parse(conversationId);
  const { limit, before } = paginationSchema.parse(query);

  await requireMembership(userId, validConversationId);

  let cursorFilter = {};

  if (before) {
    const cursorMessage = await prisma.message.findFirst({
      where: { id: before, conversationId: validConversationId },
      select: { id: true, createdAt: true },
    });

    if (!cursorMessage) {
      throw new HttpError(400, "El cursor no pertenece a esta conversación");
    }

    cursorFilter = {
      OR: [
        { createdAt: { lt: cursorMessage.createdAt } },
        {
          createdAt: cursorMessage.createdAt,
          id: { lt: cursorMessage.id },
        },
      ],
    };
  }

  const rows = await prisma.message.findMany({
    where: {
      conversationId: validConversationId,
      ...cursorFilter,
    },
    select: messageSelect,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit + 1,
  });

  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const nextCursor = hasMore ? page[page.length - 1].id : null;

  return {
    messages: page.reverse(),
    nextCursor,
  };
}
