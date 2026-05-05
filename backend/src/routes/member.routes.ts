import { Router } from "express";
import { memberController } from "../controllers/member.controller";

const router = Router();

router.post("/", memberController.create);
router.get("/", memberController.list);
router.get("/:id", memberController.getById);
router.patch("/:id", memberController.update);

export default router;
