import { Router } from "express";
import { authMiddleware } from "../../middleware/auth.middleware.js";

import {
    createTransferController,
    getTransferByIdController,
    listTransfersController,
    reverseTransferController
} from "./transfer.controller.js";

const router = Router();


router.post("/", authMiddleware, createTransferController);
router.post("/:id",authMiddleware,getTransferByIdController)
router.get("/",authMiddleware , listTransfersController);
router.post("/:id/reverse",authMiddleware, reverseTransferController);

export default router;