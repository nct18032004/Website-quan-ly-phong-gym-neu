import { Router } from "express";
import { trainerController } from "../controllers/trainer.controller";
import { requireRoles } from "../middlewares/auth.middleware";
import { validateBody } from "../middlewares/validate.middleware";
import { createTrainerSchema, patchTrainerSchema } from "../validators/trainer.validator";

const router = Router();

router.post("/", requireRoles("ADMIN"), validateBody(createTrainerSchema), trainerController.create);
router.get("/", trainerController.list);
router.get("/:id", trainerController.getById);
router.patch("/:id", requireRoles("ADMIN"), validateBody(patchTrainerSchema), trainerController.update);

export default router;
