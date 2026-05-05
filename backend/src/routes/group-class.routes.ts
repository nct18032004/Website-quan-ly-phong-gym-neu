import { Router } from "express";
import { groupClassController } from "../controllers/group-class.controller";
import { requireRoles } from "../middlewares/auth.middleware";

const router = Router();

router.get("/", groupClassController.list);
router.get("/:id", groupClassController.getById);
router.post("/", requireRoles("ADMIN"), groupClassController.create);
router.patch("/:id", requireRoles("ADMIN"), groupClassController.update);

export default router;
