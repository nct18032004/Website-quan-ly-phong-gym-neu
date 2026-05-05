import { Router } from "express";
import { requireRoles } from "../middlewares/auth.middleware";
import { validateBody } from "../middlewares/validate.middleware";
import { paymentController } from "../controllers/payment.controller";
import { payOnlineSelfSchema, vnpayCreateSchema } from "../validators/payment.validator";

const router = Router();
const staff = requireRoles("ADMIN", "STAFF");

router.get("/me", paymentController.listMine);
router.get("/vnpay/status", requireRoles("MEMBER"), paymentController.vnpayStatus);
router.post(
  "/vnpay/create",
  requireRoles("MEMBER"),
  validateBody(vnpayCreateSchema),
  paymentController.createVnpay
);
router.post(
  "/online-self",
  requireRoles("MEMBER"),
  validateBody(payOnlineSelfSchema),
  paymentController.payOnlineSelf
);
router.get("/", staff, paymentController.list);
router.post("/cash", staff, paymentController.payCash);
router.post("/online", staff, paymentController.payOnline);

export default router;
