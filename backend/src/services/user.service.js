import { prisma } from "../config/prisma.js";
import { HttpError } from "../utils/http-error.js";
import { publicUserSelect } from "../utils/public-user.js";

const DEFAULT_LIMIT = 20;

export async function listUsers(excludeUserId, limit = DEFAULT_LIMIT) {
  if (!excludeUserId) {
    throw new HttpError(401, "Autenticación requerida");
  }

  const safeLimit = Number.isInteger(limit)
    ? Math.min(Math.max(limit, 1), 100)
    : DEFAULT_LIMIT;

  return prisma.user.findMany({
    where: { id: { not: excludeUserId } },
    select: publicUserSelect,
    orderBy: { name: "asc" },
    take: safeLimit,
  });
}
