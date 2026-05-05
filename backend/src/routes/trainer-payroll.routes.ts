import { Router } from "express";
import { requireRoles } from "../middlewares/auth.middleware";
import { trainerPayrollController } from "../controllers/trainer-payroll.controller";

const router = Router();
const staff = requireRoles("ADMIN", "STAFF");
const trainerOrStaff = requireRoles("ADMIN", "STAFF", "TRAINER");

router.get("/", trainerOrStaff, trainerPayrollController.list);
router.post("/upsert", staff, trainerPayrollController.upsert);

export default router;
