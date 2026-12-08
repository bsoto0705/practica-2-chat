import { HttpError } from "../utils/http-error.js";
import { verifyToken } from "../utils/jwt.js";

export function requireAuth(req, res, next) {
  const header = req.headers.authorization;

  if (!header) {
    return next(new HttpError(401, "Token de autenticación requerido"));
  }

  const match = /^Bearer\s+(\S+)$/.exec(header.trim());

  if (!match) {
    return next(new HttpError(401, "Formato de autorización inválido"));
  }

  try {
    const payload = verifyToken(match[1]);
    req.userId = payload.sub;
    return next();
  } catch {
    return next(new HttpError(401, "Token inválido o expirado"));
  }
}
