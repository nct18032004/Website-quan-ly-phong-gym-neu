import { Router } from "express";
import { validateBody } from "../middlewares/validate.middleware";
import { chatController } from "../controllers/chat.controller";
import { chatMessageSchema } from "../validators/chat.validator";

const router = Router();

router.post("/", validateBody(chatMessageSchema), chatController.send);

export default router;
