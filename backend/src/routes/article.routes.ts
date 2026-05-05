import { Router } from "express";
import { requireRoles } from "../middlewares/auth.middleware";
import { articleController } from "../controllers/article.controller";

const router = Router();

// Member saves
router.get("/me/saves", requireRoles("MEMBER"), articleController.listSavedForMember);
router.post("/:id/save", requireRoles("MEMBER"), articleController.save);
router.patch("/:id/save", requireRoles("MEMBER"), articleController.unsave);

// Read
router.get("/", articleController.list);
router.get("/:id", articleController.getById);

// Admin CRUD
router.post("/", requireRoles("ADMIN"), articleController.create);
router.patch("/:id", requireRoles("ADMIN"), articleController.update);
router.patch("/:id/publish", requireRoles("ADMIN"), articleController.publish);
router.delete("/:id", requireRoles("ADMIN"), articleController.remove);

export default router;

