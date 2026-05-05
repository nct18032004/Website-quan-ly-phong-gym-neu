import { Router } from "express";
import { ptSessionController } from "../controllers/pt-session.controller";

const router = Router();

router.get("/", ptSessionController.list);
router.post("/complete/:bookingId", ptSessionController.complete);

export default router;
