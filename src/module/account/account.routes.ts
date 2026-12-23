import { Router } from "express";

import { authMiddleware } from "../../middleware/auth.middleware.js";

import {
    createAccountController,
    getAccountsController,
    getAccountController,
} from "./account.controller.js";

const router = Router();

router.use(authMiddleware);

router.post("/", createAccountController);
router.get("/", getAccountsController);
router.get("/:id", getAccountController);

export default router;