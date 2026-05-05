import type { Request, Response } from "express";
import { authService } from "../services/auth.service";
import { ApiResponse } from "../utils/ApiResponse";
import { asyncHandler } from "../utils/asyncHandler";

export const authController = {
  me: asyncHandler(async (req: Request, res: Response) => {
    const data = await authService.me(req.userId!);
    res.json(ApiResponse.success(data));
  }),

  registerMember: asyncHandler(async (req: Request, res: Response) => {
    const data = await authService.registerMemberPublic(req.body);
    res.status(201).json(ApiResponse.success(data));
  }),

  verifyEmail: asyncHandler(async (req: Request, res: Response) => {
    const { email, otp } = req.body as { email: string; otp: string };
    const data = await authService.verifyRegistrationEmail(email, otp);
    res.json(ApiResponse.success(data));
  }),

  login: asyncHandler(async (req: Request, res: Response) => {
    const { email, password } = req.body as { email: string; password: string };
    const data = await authService.login(email, password);
    res.json(ApiResponse.success(data, "Đăng nhập thành công"));
  }),

  refresh: asyncHandler(async (req: Request, res: Response) => {
    const { refreshToken } = req.body as { refreshToken: string };
    const data = await authService.refresh(refreshToken);
    res.json(ApiResponse.success(data, "Làm mới token thành công"));
  }),

  logout: asyncHandler(async (req: Request, res: Response) => {
    const { refreshToken } = req.body as { refreshToken?: string };
    await authService.logout(refreshToken);
    res.json(ApiResponse.success(null, "Đăng xuất thành công"));
  }),

  forgotPassword: asyncHandler(async (req: Request, res: Response) => {
    const { email } = req.body as { email: string };
    const data = await authService.requestPasswordReset(email);
    res.json(ApiResponse.success(data));
  }),

  resetPassword: asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as { email: string; otp: string; newPassword: string };
    const data = await authService.resetPassword(body.email, body.otp, body.newPassword);
    res.json(ApiResponse.success(data));
  }),

  changePassword: asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const body = req.body as { currentPassword: string; newPassword: string };
    const data = await authService.changePassword(userId, body.currentPassword, body.newPassword);
    res.json(ApiResponse.success(data));
  }),
};
