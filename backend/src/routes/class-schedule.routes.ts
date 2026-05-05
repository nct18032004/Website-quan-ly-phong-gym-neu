import { Router } from "express";
import { classScheduleController } from "../controllers/class-schedule.controller";
import { requireRoles } from "../middlewares/auth.middleware";

const router = Router();

router.get("/", classScheduleController.list);
router.get(
  "/trainer/mine",
  requireRoles("TRAINER"),
  classScheduleController.listMineTrainer
);
router.get(
  "/trainer/creatable-group-classes",
  requireRoles("TRAINER"),
  classScheduleController.listCreatableGroupClasses
);
router.get("/:id", classScheduleController.getById);
router.post(
  "/",
  requireRoles("ADMIN", "STAFF", "TRAINER"),
  classScheduleController.create
);
router.patch(
  "/:id/cancel",
  requireRoles("ADMIN", "STAFF", "TRAINER"),
  classScheduleController.cancel
);
router.patch(
  "/:id",
  requireRoles("ADMIN", "STAFF", "TRAINER"),
  classScheduleController.update
);

export default router;
