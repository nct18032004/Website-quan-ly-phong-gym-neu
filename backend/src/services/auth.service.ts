import { prisma } from "../config/prisma";
import { AppError } from "../errors/AppError";
import bcrypt from "bcryptjs";
import { hashPassword, verifyPassword } from "../utils/password.util";
import { signAccessToken, signRefreshToken, verifyRefreshToken } from "../utils/jwt.util";
import { sha256Hex, randomOtp } from "../utils/crypto.util";
import { permissionsForRole } from "../utils/permissions.util";
import { isSmtpConfigured, sendOtpEmail } from "./mail.service";

export class AuthService {
  async login(email: string, password: string) {
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase().trim() } });
    if (!user || !user.isActive) {
      throw new AppError(401, "Email hoặc mật khẩu không đúng", "INVALID_CREDENTIALS");
    }
    const ok = await verifyPassword(password, user.passwordHash);
    if (!ok) {
      throw new AppError(401, "Email hoặc mật khẩu không đúng", "INVALID_CREDENTIALS");
    }

    if (!user.emailVerified && user.role === "MEMBER") {
      throw new AppError(
        403,
        "Vui lòng xác thực email (OTP) trước khi đăng nhập.",
        "EMAIL_NOT_VERIFIED"
      );
    }

    const accessToken = signAccessToken({ sub: user.id, role: user.role });
    const refreshToken = signRefreshToken({ sub: user.id });
    const refreshHash = sha256Hex(refreshToken);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await prisma.refreshToken.create({
      data: { userId: user.id, tokenHash: refreshHash, expiresAt },
    });

    await prisma.user.update({
      where: { id: user.id },
      data: { updatedAt: new Date() },
    });

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        phone: user.phone,
        avatarUrl: user.avatarUrl,
        emailVerified: user.emailVerified,
      },
    };
  }

  async refresh(refreshToken: string) {
    let sub: string;
    try {
      sub = verifyRefreshToken(refreshToken).sub;
    } catch {
      throw new AppError(401, "Refresh token không hợp lệ", "INVALID_REFRESH");
    }
    const hash = sha256Hex(refreshToken);
    const stored = await prisma.refreshToken.findFirst({
      where: { userId: sub, tokenHash: hash, expiresAt: { gt: new Date() } },
    });
    if (!stored) {
      throw new AppError(401, "Phiên đăng nhập không hợp lệ", "INVALID_REFRESH");
    }

    const user = await prisma.user.findUnique({ where: { id: sub } });
    if (!user?.isActive) {
      throw new AppError(401, "Tài khoản không khả dụng", "ACCOUNT_DISABLED");
    }

    await prisma.refreshToken.delete({ where: { id: stored.id } });

    const newAccess = signAccessToken({ sub: user.id, role: user.role });
    const newRefresh = signRefreshToken({ sub: user.id });
    const newHash = sha256Hex(newRefresh);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await prisma.refreshToken.create({
      data: { userId: user.id, tokenHash: newHash, expiresAt },
    });

    return { accessToken: newAccess, refreshToken: newRefresh };
  }

  async logout(refreshToken: string | undefined) {
    if (!refreshToken) return;
    const hash = sha256Hex(refreshToken);
    await prisma.refreshToken.deleteMany({ where: { tokenHash: hash } });
  }

  async requestPasswordReset(email: string) {
    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });
    if (!user) {
      return { message: "Nếu email tồn tại, mã OTP đã được gửi." };
    }
    const otp = randomOtp(6);
    const otpHash = await bcrypt.hash(otp, 10);
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
    await prisma.passwordResetToken.deleteMany({ where: { userId: user.id } });
    await prisma.passwordResetToken.create({
      data: { userId: user.id, otpHash, expiresAt },
    });

    const sent = await sendOtpEmail(
      user.email,
      "Mã OTP đặt lại mật khẩu — NEU FitHub",
      `Mã OTP của bạn: ${otp}. Có hiệu lực trong 15 phút. Nếu bạn không yêu cầu, hãy bỏ qua email này.`
    );
    if (sent) {
      return { message: "Nếu email tồn tại, mã OTP đã được gửi." };
    }
    if (process.env.OTP_RETURN_IN_RESPONSE === "true") {
      return {
        message: isSmtpConfigured()
          ? "Không gửi được email; OTP chỉ trả trong API vì OTP_RETURN_IN_RESPONSE=true."
          : "SMTP chưa cấu hình — OTP trong API (OTP_RETURN_IN_RESPONSE):",
        otp,
      };
    }
    if (process.env.NODE_ENV !== "production") {
      // Không đưa OTP ra client; chỉ ghi log server khi dev / SMTP lỗi.
      console.warn(`[auth][dev] forgot-password OTP for ${user.email}: ${otp}`);
    }
    return { message: "Nếu email tồn tại, mã OTP đã được gửi." };
  }

  async resetPassword(email: string, otp: string, newPassword: string) {
    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });
    if (!user) {
      throw new AppError(400, "Mã OTP không hợp lệ", "INVALID_OTP");
    }
    const token = await prisma.passwordResetToken.findFirst({
      where: { userId: user.id, usedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "desc" },
    });
    if (!token) {
      throw new AppError(400, "Mã OTP không hợp lệ hoặc hết hạn", "INVALID_OTP");
    }
    const match = await verifyPassword(otp, token.otpHash);
    if (!match) {
      throw new AppError(400, "Mã OTP không đúng", "INVALID_OTP");
    }
    const passwordHash = await hashPassword(newPassword);
    await prisma.$transaction([
      prisma.user.update({ where: { id: user.id }, data: { passwordHash } }),
      prisma.passwordResetToken.update({
        where: { id: token.id },
        data: { usedAt: new Date() },
      }),
      prisma.refreshToken.deleteMany({ where: { userId: user.id } }),
    ]);
    return { message: "Đặt lại mật khẩu thành công" };
  }

  async me(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        member: { select: { id: true } },
        trainer: { select: { id: true } },
      },
    });
    if (!user?.isActive) {
      throw new AppError(401, "Tài khoản không khả dụng", "UNAUTHORIZED");
    }
    return {
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        phone: user.phone,
        avatarUrl: user.avatarUrl,
        emailVerified: user.emailVerified,
      },
      permissions: permissionsForRole(user.role),
      memberId: user.member?.id ?? null,
      trainerId: user.trainer?.id ?? null,
    };
  }

  async registerMemberPublic(data: {
    email: string;
    password: string;
    fullName: string;
    phone?: string;
  }) {
    const email = data.email.toLowerCase().trim();
    const exists = await prisma.user.findUnique({ where: { email } });
    if (exists) {
      throw new AppError(409, "Email đã được sử dụng", "DUPLICATE_EMAIL");
    }
    const otp = randomOtp(6);
    const otpHash = await bcrypt.hash(otp, 10);
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
    const passwordHash = await hashPassword(data.password);
    const memberCode = `HV${Date.now().toString(36).toUpperCase()}`;

    await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email,
          passwordHash,
          fullName: data.fullName,
          phone: data.phone,
          role: "MEMBER",
          emailVerified: false,
        },
      });
      await tx.member.create({
        data: { userId: user.id, memberCode },
      });
      await tx.emailVerificationToken.deleteMany({ where: { userId: user.id } });
      await tx.emailVerificationToken.create({
        data: { userId: user.id, otpHash, expiresAt },
      });
    });

    const sent = await sendOtpEmail(
      email,
      "Xác thực email đăng ký — NEU FitHub",
      `Chào ${data.fullName},\n\nMã OTP xác thực email: ${otp}. Có hiệu lực trong 30 phút.\n\nNEU FitHub`
    );
    if (sent) {
      return { message: "Đã tạo tài khoản. Vui lòng kiểm tra email để lấy mã OTP xác thực." };
    }
    if (process.env.OTP_RETURN_IN_RESPONSE === "true") {
      return {
        message: isSmtpConfigured()
          ? "Không gửi được email xác thực; OTP trong API (OTP_RETURN_IN_RESPONSE)."
          : "SMTP chưa cấu hình — OTP trong API (OTP_RETURN_IN_RESPONSE):",
        otp,
      };
    }
    if (process.env.NODE_ENV !== "production") {
      console.warn(`[auth][dev] verify-email OTP for ${email}: ${otp}`);
    }
    return {
      message:
        "Đã tạo tài khoản. Kiểm tra hộp thư (và spam) để lấy OTP. Nếu không có email, cấu hình SMTP trong backend/.env — môi trường dev: xem log server để lấy mã.",
    };
  }

  async verifyRegistrationEmail(email: string, otp: string) {
    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });
    if (!user) {
      throw new AppError(400, "Mã OTP không hợp lệ", "INVALID_OTP");
    }
    const token = await prisma.emailVerificationToken.findFirst({
      where: { userId: user.id, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "desc" },
    });
    if (!token) {
      throw new AppError(400, "Mã OTP hết hạn hoặc không hợp lệ", "INVALID_OTP");
    }
    const match = await verifyPassword(otp, token.otpHash);
    if (!match) {
      throw new AppError(400, "Mã OTP không đúng", "INVALID_OTP");
    }
    await prisma.$transaction([
      prisma.user.update({ where: { id: user.id }, data: { emailVerified: true } }),
      prisma.emailVerificationToken.deleteMany({ where: { userId: user.id } }),
    ]);
    return { message: "Xác thực email thành công. Bạn có thể đăng nhập." };
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new AppError(404, "Không tìm thấy người dùng", "NOT_FOUND");
    }
    const ok = await verifyPassword(currentPassword, user.passwordHash);
    if (!ok) {
      throw new AppError(400, "Mật khẩu hiện tại không đúng", "INVALID_PASSWORD");
    }
    const passwordHash = await hashPassword(newPassword);
    await prisma.user.update({ where: { id: userId }, data: { passwordHash } });
    await prisma.refreshToken.deleteMany({ where: { userId } });
    return { message: "Đổi mật khẩu thành công" };
  }
}

export const authService = new AuthService();
