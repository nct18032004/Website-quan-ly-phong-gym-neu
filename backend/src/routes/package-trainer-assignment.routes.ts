import { Router } from "express";
import { requireRoles } from "../middlewares/auth.middleware";
import { validateBody } from "../middlewares/validate.middleware";
import { packageTrainerAssignmentController } from "../controllers/package-trainer-assignment.controller";
import { assignPackageTrainerSchema } from "../validators/package-trainer-assignment.validator";

const router = Router();
const admin = requireRoles("ADMIN");

router.get("/mine", requireRoles("TRAINER"), packageTrainerAssignmentController.listMine);
router.get("/by-package/:packageId", admin, packageTrainerAssignmentController.listByPackage);
router.post("/", admin, validateBody(assignPackageTrainerSchema), packageTrainerAssignmentController.assign);
router.delete("/:id", admin, packageTrainerAssignmentController.remove);

export default router;
