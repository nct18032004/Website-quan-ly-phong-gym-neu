import type { ErrorRequestHandler } from "express";
import { AppError } from "../errors/AppError";
import { ApiResponse } from "../utils/ApiResponse";
import { mapPrismaError } from "../utils/prisma-error.mapper";
import { ZodError } from "zod";

export const errorMiddleware: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof AppError) {
    res.status(err.statusCode).json(ApiResponse.error(err.message, err.code, err.details));
    return;
  }
  if (err instanceof ZodError) {
    res.status(400).json(
      ApiResponse.error("Dữ liệu không hợp lệ", "VALIDATION_ERROR", err.flatten())
    );
    return;
  }
  const prismaMapped = mapPrismaError(err);
  if (prismaMapped) {
    console.error("[Prisma]", err);
    res
      .status(prismaMapped.statusCode)
      .json(ApiResponse.error(prismaMapped.message, prismaMapped.code, prismaMapped.details));
    return;
  }
  console.error(err);
  res.status(500).json(ApiResponse.error("Lỗi máy chủ nội bộ", "INTERNAL_ERROR"));
};
