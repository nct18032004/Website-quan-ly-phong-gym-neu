import { Router } from "express";
import { requireRoles } from "../middlewares/auth.middleware";
import { validateBody } from "../middlewares/validate.middleware";
import { packageAnnouncementController } from "../controllers/package-announcement.controller";
import { createPackageAnnouncementSchema, updatePackageAnnouncementSchema } from "../validators/package-announcement.validator";

const router = Router();
const admin = requireRoles("ADMIN");

router.get("/", admin, packageAnnouncementController.listAdmin);
router.post("/", admin, validateBody(createPackageAnnouncementSchema), packageAnnouncementController.create);
router.patch("/:id", admin, validateBody(updatePackageAnnouncementSchema), packageAnnouncementController.update);
router.patch("/:id/publish", admin, packageAnnouncementController.publish);
router.delete("/:id", admin, packageAnnouncementController.remove);

export default router;
