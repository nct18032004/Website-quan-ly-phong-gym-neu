import { Router } from "express";
import { requireRoles } from "../middlewares/auth.middleware";
import { reportController } from "../controllers/report.controller";

const router = Router();
const staff = requireRoles("ADMIN", "STAFF");

router.get("/dashboard/analytics", staff, reportController.dashboardAnalytics);
router.get("/dashboard", staff, reportController.dashboard);
router.get("/member-overview", requireRoles("MEMBER"), reportController.memberOverview);
router.get("/trainer-overview", requireRoles("TRAINER"), reportController.trainerOverview);

export default router;
