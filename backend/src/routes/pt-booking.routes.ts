import { Router } from "express";
import { ptBookingController } from "../controllers/pt-booking.controller";
import { requireRoles } from "../middlewares/auth.middleware";

const router = Router();

router.get("/", ptBookingController.list);
router.get("/:id", ptBookingController.getById);
router.post("/", requireRoles("ADMIN", "STAFF", "MEMBER"), ptBookingController.create);
router.patch(
  "/:id/status",
  requireRoles("ADMIN", "STAFF", "TRAINER"),
  ptBookingController.setStatus
);

export default router;
