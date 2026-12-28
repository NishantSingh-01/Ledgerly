import { Router } from "express";
import { listAuditLogsController } from "./audit.controller.js";
import { authMiddleware } from "../../middleware/auth.middleware.js";

const router = Router();

router.get("/", authMiddleware, listAuditLogsController);

export default router;