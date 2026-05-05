import { Router } from "express";
import { packageAnnouncementController } from "../controllers/package-announcement.controller";

const router = Router();

router.get("/package-announcements", packageAnnouncementController.listPublished);

export default router;
