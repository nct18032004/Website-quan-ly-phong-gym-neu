import { Router } from "express";
import { requireRoles } from "../middlewares/auth.middleware";
import { validateBody } from "../middlewares/validate.middleware";
import { trainerMemberApprovalController } from "../controllers/trainer-member-approval.controller";
import {
  trainerApprovalRequestSchema,
  trainerApprovalReviewSchema,
  trainerApprovalStaffCreateSchema,
} from "../validators/trainer-member-approval.validator";

const router = Router();
const staff = requireRoles("ADMIN", "STAFF");

router.post(
  "/request",
  requireRoles("MEMBER"),
  validateBody(trainerApprovalRequestSchema),
  trainerMemberApprovalController.request
);
router.get("/me", requireRoles("MEMBER"), trainerMemberApprovalController.listMineMember);
router.post(
  "/",
  staff,
  validateBody(trainerApprovalStaffCreateSchema),
  trainerMemberApprovalController.createByStaff
);
router.get("/trainer", requireRoles("TRAINER"), trainerMemberApprovalController.listForTrainer);
router.patch(
  "/:id/review",
  requireRoles("TRAINER"),
  validateBody(trainerApprovalReviewSchema),
  trainerMemberApprovalController.review
);

export default router;
