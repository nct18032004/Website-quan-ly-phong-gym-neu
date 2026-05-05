import { Router } from "express";
import { validateBody } from "../middlewares/validate.middleware";
import { accountController } from "../controllers/account.controller";
import { patchAccountSchema } from "../validators/account.validator";

const router = Router();

router.get("/me", accountController.getMe);
router.patch("/me", validateBody(patchAccountSchema), accountController.patchMe);

export default router;
