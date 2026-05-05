import { Router } from "express";
import { notificationController } from "../controllers/notification.controller";
import { requireRoles } from "../middlewares/auth.middleware";
import { validateBody } from "../middlewares/validate.middleware";
import { adminBroadcastSchema, trainerBroadcastSchema } from "../validators/notification.validator";

const router = Router();
const adminStaff = requireRoles("ADMIN", "STAFF");

router.get("/me", notificationController.listMine);
router.post("/", adminStaff, notificationController.create);
router.post(
  "/admin/broadcast",
  adminStaff,
  validateBody(adminBroadcastSchema),
  notificationController.adminBroadcast
);
router.post(
  "/trainer/broadcast",
  requireRoles("TRAINER"),
  validateBody(trainerBroadcastSchema),
  notificationController.trainerBroadcast
);
router.patch("/:id/read", notificationController.markRead);

export default router;
