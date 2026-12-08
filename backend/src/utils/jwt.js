import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

const ALGORITHM = "HS256";
const EXPIRES_IN = "8h";

export function createToken(userId) {
  return jwt.sign({}, env.JWT_SECRET, {
    algorithm: ALGORITHM,
    subject: String(userId),
    expiresIn: EXPIRES_IN,
  });
}

export function verifyToken(token) {
  const payload = jwt.verify(token, env.JWT_SECRET, {
    algorithms: [ALGORITHM],
  });

  if (typeof payload === "string" || !payload.sub) {
    throw new Error("Token inválido");
  }

  return payload;
}
