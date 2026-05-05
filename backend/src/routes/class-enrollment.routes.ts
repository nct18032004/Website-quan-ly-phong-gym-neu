import { Router } from "express";
import { classEnrollmentController } from "../controllers/class-enrollment.controller";
import { requireRoles } from "../middlewares/auth.middleware";

const router = Router();

router.get("/me", requireRoles("MEMBER"), classEnrollmentController.listMine);
router.post("/", requireRoles("ADMIN", "STAFF", "MEMBER"), classEnrollmentController.enroll);
router.patch("/:id/cancel", requireRoles("ADMIN", "STAFF", "MEMBER"), classEnrollmentController.cancel);
router.patch(
  "/:id/attendance",
  requireRoles("ADMIN", "STAFF"),
  classEnrollmentController.attendance
);

export default router;
