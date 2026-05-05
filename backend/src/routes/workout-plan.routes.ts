import { Router } from "express";
import { workoutPlanController } from "../controllers/workout-plan.controller";

const router = Router();

router.get("/member/:memberId", workoutPlanController.listByMember);
router.get("/:id", workoutPlanController.getById);
router.post("/", workoutPlanController.create);

export default router;
