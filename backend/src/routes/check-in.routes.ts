import { Router } from "express";
import { checkInController } from "../controllers/check-in.controller";
import { requireRoles } from "../middlewares/auth.middleware";
import { validateBody } from "../middlewares/validate.middleware";
import { memberGymCheckInSchema, staffCheckInSchema } from "../validators/check-in.validator";

const router = Router();
const staff = requireRoles("ADMIN", "STAFF");
const member = requireRoles("MEMBER");

router.get("/me", member, checkInController.listMine);
router.post("/me", member, validateBody(memberGymCheckInSchema), checkInController.selfGymVisit);

router.get("/", staff, checkInController.list);
router.post("/", staff, validateBody(staffCheckInSchema), checkInController.createStaff);
router.patch("/:id/checkout", staff, checkInController.checkOut);

export default router;
