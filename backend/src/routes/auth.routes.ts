import { Router } from "express";
import { authController } from "../controllers/auth.controller";
import { authMiddleware } from "../middlewares/auth.middleware";
import { validateBody } from "../middlewares/validate.middleware";
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  refreshSchema,
  resetPasswordSchema,
  registerMemberSchema,
  verifyEmailSchema,
} from "../validators/auth.validator";

const router = Router();

router.post("/register", validateBody(registerMemberSchema), authController.registerMember);
router.post("/verify-email", validateBody(verifyEmailSchema), authController.verifyEmail);
router.post("/login", validateBody(loginSchema), authController.login);
router.post("/refresh", validateBody(refreshSchema), authController.refresh);
router.post("/logout", authController.logout);
router.post("/forgot-password", validateBody(forgotPasswordSchema), authController.forgotPassword);
router.post("/reset-password", validateBody(resetPasswordSchema), authController.resetPassword);
router.post(
  "/change-password",
  authMiddleware(),
  validateBody(changePasswordSchema),
  authController.changePassword
);
router.get("/me", authMiddleware(), authController.me);

export default router;
