import { z } from "zod";

const optionalBase64Image = z
  .string()
  .max(12_000_000)
  .optional()
  .nullable()
  .refine(
    (v) => v == null || v === "" || /^data:image\/(png|jpeg|jpg|gif|webp);base64,/.test(v),
    "Ảnh phải là chuỗi data URL (data:image/...;base64,...)"
  );

const htmlField = z.string().max(500_000).optional().nullable();

export const createTrainerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6).max(200),
  fullName: z.string().min(2).max(120),
  phone: z.string().max(30).optional().nullable(),
  bio: htmlField,
  specialties: htmlField,
  certificateSummary: htmlField,
  pricePerSession: z.coerce.number().min(0),
  commissionPercent: z.coerce.number().min(0).max(100).optional().nullable(),
  avatarUrl: optionalBase64Image,
});

export const patchTrainerSchema = z.object({
  bio: htmlField,
  specialties: htmlField,
  certificateSummary: htmlField,
  pricePerSession: z.coerce.number().min(0).optional(),
  commissionPercent: z.coerce.number().min(0).max(100).nullable().optional(),
  isActive: z.boolean().optional(),
  avatarUrl: optionalBase64Image,
});
