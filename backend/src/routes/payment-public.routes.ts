import { Router } from "express";
import { paymentController } from "../controllers/payment.controller";

const router = Router();

/** VNPAY redirect (không JWT). */
router.get("/vnpay/return", paymentController.vnpayReturn);
/** VNPAY IPN (không JWT). */
router.get("/vnpay/ipn", paymentController.vnpayIpn);

export default router;
