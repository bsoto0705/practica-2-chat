import bcrypt from "bcryptjs";
import { prisma } from "../config/prisma.js";
import { HttpError } from "../utils/http-error.js";
import { createToken } from "../utils/jwt.js";
import { publicUserSelect } from "../utils/public-user.js";

const SALT_ROUNDS = 10;

export async function registerUser({ name, email, password }) {
  const existing = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  if (existing) {
    throw new HttpError(409, "El correo ya está registrado");
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  try {
    const user = await prisma.user.create({
      data: { name, email, password: passwordHash },
      select: publicUserSelect,
    });

    return { user, token: createToken(user.id) };
  } catch (error) {
    if (error?.code === "P2002") {
      throw new HttpError(409, "El correo ya está registrado");
    }
    throw error;
  }
}

export async function loginUser({ email, password }) {
  const record = await prisma.user.findUnique({
    where: { email },
    select: { ...publicUserSelect, password: true },
  });

  if (!record) {
    throw new HttpError(401, "Credenciales inválidas");
  }

  const { password: passwordHash, ...user } = record;
  const passwordMatches = await bcrypt.compare(password, passwordHash);

  if (!passwordMatches) {
    throw new HttpError(401, "Credenciales inválidas");
  }

  return { user, token: createToken(user.id) };
}
