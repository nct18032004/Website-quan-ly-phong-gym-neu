import { Router } from "express";
import { equipmentController } from "../controllers/equipment.controller";

const router = Router();

router.get("/", equipmentController.list);
router.get("/:id", equipmentController.getById);
router.post("/", equipmentController.create);

export default router;
