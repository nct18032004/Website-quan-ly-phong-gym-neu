import { Router } from "express";
import { bodyMetricController } from "../controllers/body-metric.controller";

const router = Router();

router.get("/member/:memberId", bodyMetricController.list);
router.post("/member/:memberId", bodyMetricController.create);

export default router;
