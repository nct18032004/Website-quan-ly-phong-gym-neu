import { Router } from "express";
import { requireRoles } from "../middlewares/auth.middleware";
import { validateBody } from "../middlewares/validate.middleware";
import { memberSubscriptionController } from "../controllers/member-subscription.controller";
import { createMySubscriptionSchema } from "../validators/member-subscription.validator";

const router = Router();
const staff = requireRoles("ADMIN", "STAFF");

router.post(
  "/me",
  requireRoles("MEMBER"),
  validateBody(createMySubscriptionSchema),
  memberSubscriptionController.createMine
);
router.get("/me", requireRoles("MEMBER"), memberSubscriptionController.listMine);

router.post("/", staff, memberSubscriptionController.create);
router.get("/", staff, memberSubscriptionController.listAll);
router.get("/member/:memberId", memberSubscriptionController.listByMember);
router.get("/:id", memberSubscriptionController.getById);

export default router;
