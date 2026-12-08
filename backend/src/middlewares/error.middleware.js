import { ZodError } from "zod";
import { HttpError } from "../utils/http-error.js";

export function errorMiddleware(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  let status = 500;
  let message = "Error interno del servidor";

  if (error instanceof HttpError) {
    status = error.status;
    message = error.message;
  } else if (error instanceof ZodError) {
    status = 400;
    message = error.issues[0]?.message ?? "Datos inválidos";
  } else if (error?.type === "entity.parse.failed") {
    status = 400;
    message = "JSON inválido";
  } else if (error?.code === "P2002") {
    status = 409;
    message = "El recurso ya existe";
  }

  if (status >= 500) {
    console.error(error);
    message = "Error interno del servidor";
  }

  res.status(status).json({ error: message });
}
