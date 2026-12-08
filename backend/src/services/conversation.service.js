import { prisma } from "../config/prisma.js";
import { HttpError } from "../utils/http-error.js";
import { publicUserSelect } from "../utils/public-user.js";
import { uuidSchema } from "../validators/schemas.js";

const conversationInclude = {
  members: {
    select: {
      user: { select: publicUserSelect },
    },
  },
};

export async function createConversation(userId, { title, memberIds }) {
  const uniqueMemberIds = [...new Set([userId, ...memberIds])];

  if (uniqueMemberIds.length < 2) {
    throw new HttpError(
      400,
      "La conversación debe incluir al menos dos usuarios distintos",
    );
  }

  const users = await prisma.user.findMany({
    where: { id: { in: uniqueMemberIds } },
    select: { id: true },
  });

  if (users.length !== uniqueMemberIds.length) {
    throw new HttpError(400, "Uno o más usuarios no existen");
  }

  return prisma.conversation.create({
    data: {
      title: title?.trim() || null,
      members: {
        create: uniqueMemberIds.map((memberId) => ({ userId: memberId })),
      },
    },
    include: conversationInclude,
  });
}

export async function listConversations(userId) {
  return prisma.conversation.findMany({
    where: { members: { some: { userId } } },
    include: conversationInclude,
    orderBy: { createdAt: "desc" },
  });
}

export async function requireMembership(userId, conversationId) {
  const validConversationId = uuidSchema.parse(conversationId);

  const membership = await prisma.conversationMember.findUnique({
    where: {
      userId_conversationId: {
        userId,
        conversationId: validConversationId,
      },
    },
  });

  if (!membership) {
    throw new HttpError(403, "No perteneces a esta conversación");
  }

  return membership;
}
