import { Router } from "express";
import { requireRoles } from "../middlewares/auth.middleware";
import { validateBody } from "../middlewares/validate.middleware";
import { classCheckInRequestController } from "../controllers/class-check-in-request.controller";
import {
  classCheckInRequestSchema,
  classCheckInReviewSchema,
} from "../validators/class-check-in-request.validator";

const router = Router();

router.post(
  "/request",
  requireRoles("MEMBER"),
  validateBody(classCheckInRequestSchema),
  classCheckInRequestController.request
);
router.get("/me", requireRoles("MEMBER"), classCheckInRequestController.listMine);
router.get(
  "/pending",
  requireRoles("TRAINER", "ADMIN", "STAFF"),
  classCheckInRequestController.listPending
);
router.patch(
  "/:id/review",
  requireRoles("TRAINER", "ADMIN", "STAFF"),
  validateBody(classCheckInReviewSchema),
  classCheckInRequestController.review
);

export default router;
