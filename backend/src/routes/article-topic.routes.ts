import { Router } from "express";
import { requireRoles } from "../middlewares/auth.middleware";
import { validateBody } from "../middlewares/validate.middleware";
import { articleTopicController } from "../controllers/article-topic.controller";
import { createArticleTopicSchema } from "../validators/article-topic.validator";

const router = Router();

router.get("/", articleTopicController.list);
router.post("/", requireRoles("ADMIN"), validateBody(createArticleTopicSchema), articleTopicController.create);

export default router;
