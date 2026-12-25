import { Router } from "express";
import { authMiddleware } from "../../middleware/auth.middleware.js";

import {
    createTransferController
} from "./transfer.controller.js";

const router = Router();


router.post("/", authMiddleware, createTransferController);

export default router;