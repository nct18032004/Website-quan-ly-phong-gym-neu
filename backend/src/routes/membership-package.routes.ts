import { Router } from "express";
import { membershipPackageController } from "../controllers/membership-package.controller";
import { requireRoles } from "../middlewares/auth.middleware";

const router = Router();

router.get("/", membershipPackageController.list);
router.get("/:id", membershipPackageController.getById);
router.post("/", requireRoles("ADMIN"), membershipPackageController.create);
router.patch("/:id", requireRoles("ADMIN"), membershipPackageController.update);

export default router;
