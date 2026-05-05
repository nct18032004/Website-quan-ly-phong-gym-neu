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

export const patchAccountSchema = z.object({
  fullName: z.string().min(2).max(120).optional(),
  phone: z.string().max(30).optional().nullable(),
  avatarUrl: optionalBase64Image,
  dateOfBirth: z.string().max(32).optional().nullable(),
  gender: z.enum(["MALE", "FEMALE", "OTHER"]).optional().nullable(),
  address: z.string().max(4000).optional().nullable(),
  idCard: z.string().max(40).optional().nullable(),
  cardPhotoUrl: optionalBase64Image,
});
