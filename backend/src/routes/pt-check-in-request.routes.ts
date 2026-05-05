import { Router } from "express";
import { requireRoles } from "../middlewares/auth.middleware";
import { validateBody } from "../middlewares/validate.middleware";
import { ptCheckInRequestController } from "../controllers/pt-check-in-request.controller";
import { ptCheckInReviewSchema, ptCheckInRequestSchema } from "../validators/pt-check-in-request.validator";

const router = Router();

router.post(
  "/request",
  requireRoles("MEMBER"),
  validateBody(ptCheckInRequestSchema),
  ptCheckInRequestController.request
);
router.get("/me", requireRoles("MEMBER"), ptCheckInRequestController.listMine);
router.get("/trainer/pending", requireRoles("TRAINER", "ADMIN"), ptCheckInRequestController.listPendingTrainer);
router.patch(
  "/:id/review",
  requireRoles("TRAINER", "ADMIN"),
  validateBody(ptCheckInReviewSchema),
  ptCheckInRequestController.review
);

export default router;
