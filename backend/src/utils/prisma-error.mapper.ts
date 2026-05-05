import { Prisma } from "@prisma/client";
import { AppError } from "../errors/AppError";

/**
 * Chuyển lỗi Prisma thành thông điệp tiếng Việt, không lộ SQL / chi tiết kỹ thuật cho client.
 */
export function mapPrismaError(err: unknown): AppError | null {
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    switch (err.code) {
      case "P2002":
        return new AppError(
          409,
          "Dữ liệu đã tồn tại (trùng mã hoặc khóa duy nhất). Vui lòng kiểm tra lại.",
          "UNIQUE_CONSTRAINT"
        );
      case "P2003":
        return new AppError(
          409,
          "Không thể xóa hoặc cập nhật: bản ghi đang được sử dụng bởi dữ liệu liên quan (ràng buộc tham chiếu). Hãy xóa hoặc gỡ liên kết các bản ghi con trước.",
          "FOREIGN_KEY_CONSTRAINT"
        );
      case "P2014":
        return new AppError(
          409,
          "Thao tác không hợp lệ: vi phạm ràng buộc quan hệ giữa các bảng dữ liệu.",
          "RELATION_VIOLATION"
        );
      case "P2015":
        return new AppError(400, "Không tìm thấy bản ghi liên quan được tham chiếu.", "RELATED_NOT_FOUND");
      case "P2025":
        return new AppError(404, "Không tìm thấy bản ghi hoặc bản ghi đã bị xóa.", "NOT_FOUND");
      default:
        return new AppError(
          400,
          "Không thực hiện được thao tác trên dữ liệu. Vui lòng kiểm tra lại hoặc liên hệ quầy lễ tân.",
          "DATABASE_CONSTRAINT"
        );
    }
  }

  if (err instanceof Prisma.PrismaClientValidationError) {
    return new AppError(400, "Dữ liệu gửi lên không khớp với định dạng yêu cầu.", "VALIDATION_ERROR");
  }

  return null;
}
