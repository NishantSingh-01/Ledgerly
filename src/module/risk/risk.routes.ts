import { Router } from "express";

import { authMiddleware } from "../../middleware/auth.middleware.js";

import { getPendingRiskController } from "./risk.controller.js";
import { adminMiddleware } from "../../middleware/admin.middleware.js";

const router = Router();

router.use(authMiddleware);
router.use(adminMiddleware);

router.get("/pending", getPendingRiskController);

export default router;