import { Router } from "express";
import { requireRoles } from "../middlewares/auth.middleware";
import { invoiceController } from "../controllers/invoice.controller";

const router = Router();
const staff = requireRoles("ADMIN", "STAFF");
const memberOnly = requireRoles("MEMBER");

router.get("/me", memberOnly, invoiceController.listMine);
router.get("/", staff, invoiceController.list);
router.get("/:id", staff, invoiceController.getById);
router.post("/", staff, invoiceController.create);

export default router;
