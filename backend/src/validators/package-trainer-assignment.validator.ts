import { z } from "zod";

export const assignPackageTrainerSchema = z.object({
  packageId: z.string().cuid(),
  trainerId: z.string().cuid(),
});
