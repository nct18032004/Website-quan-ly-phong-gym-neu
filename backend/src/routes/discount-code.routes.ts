import { Router } from "express";
import { discountCodeController } from "../controllers/discount-code.controller";

const router = Router();

router.get("/", discountCodeController.list);
router.get("/:id", discountCodeController.getById);
router.post("/", discountCodeController.create);
router.patch("/:id", discountCodeController.update);

export default router;
