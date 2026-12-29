import { Router } from "express";

import { authMiddleware } from "../../middleware/auth.middleware";
import { rejectRiskController } from "./risk.controller"
import { getPendingRiskController } from "./risk.controller";
import { adminMiddleware } from "../../middleware/admin.middleware";
import { approveRiskController } from "./risk.controller"

const router = Router();

router.use(authMiddleware);
router.use(adminMiddleware);

router.get("/pending", getPendingRiskController)
router.post("/:transferId/approve", approveRiskController)
router.post("/:transferId/reject", rejectRiskController);

export default router;