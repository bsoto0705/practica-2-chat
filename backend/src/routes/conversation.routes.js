import { Router } from "express";
import {
  create,
  history,
  list,
  sendMessage,
} from "../controllers/conversation.controller.js";
import { requireAuth } from "../middlewares/auth.middleware.js";

export const conversationRouter = Router();

conversationRouter.use(requireAuth);

conversationRouter.post("/", create);
conversationRouter.get("/", list);
conversationRouter.get("/:id/messages", history);
conversationRouter.post("/:id/messages", sendMessage);
