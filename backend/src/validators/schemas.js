import { z } from "zod";

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("El correo no es válido");

const MAX_BCRYPT_BYTES = 72;

const withinBcryptLimit = (value) =>
  new TextEncoder().encode(value).length <= MAX_BCRYPT_BYTES;

const passwordSchema = z
  .string()
  .min(8, "La contraseña debe tener al menos 8 caracteres")
  .refine(withinBcryptLimit, {
    message: `La contraseña no puede superar ${MAX_BCRYPT_BYTES} bytes`,
  });

const loginPasswordSchema = z
  .string()
  .min(1, "La contraseña es obligatoria")
  .refine(withinBcryptLimit, {
    message: `La contraseña no puede superar ${MAX_BCRYPT_BYTES} bytes`,
  });

export const uuidSchema = z.uuid();

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "El nombre debe tener al menos 2 caracteres")
    .max(100, "El nombre no puede superar 100 caracteres"),
  email: emailSchema,
  password: passwordSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  password: loginPasswordSchema,
});

export const conversationSchema = z.object({
  title: z.string().trim().optional(),
  memberIds: z
    .array(uuidSchema)
    .min(1, "Debes indicar al menos otro participante"),
});

export const messageSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "El mensaje no puede estar vacío")
    .max(4000, "El mensaje no puede superar 4000 caracteres"),
});

export const paginationSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(30),
  before: uuidSchema.optional(),
});
