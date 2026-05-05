import type { RequestHandler } from "express";
import { AppError } from "../errors/AppError";
import { verifyAccessToken } from "../utils/jwt.util";
import type { UserRole } from "@prisma/client";

export function authMiddleware(required = true): RequestHandler {
  return (req, _res, next) => {
    const header = req.headers.authorization;
    const token = header?.startsWith("Bearer ") ? header.slice(7) : undefined;
    if (!token) {
      if (required) return next(new AppError(401, "Chưa đăng nhập", "UNAUTHORIZED"));
      return next();
    }
    try {
      const payload = verifyAccessToken(token);
      req.userId = payload.sub;
      req.userRole = payload.role as UserRole;
      next();
    } catch {
      next(new AppError(401, "Token không hợp lệ hoặc hết hạn", "INVALID_TOKEN"));
    }
  };
}

export function requireRoles(...roles: UserRole[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.userRole) {
      return next(new AppError(403, "Không có quyền", "FORBIDDEN"));
    }
    if (!roles.includes(req.userRole)) {
      return next(new AppError(403, "Không đủ quyền truy cập", "FORBIDDEN"));
    }
    next();
  };
}
