import { Router } from "express";

import { authMiddleware } from "../../middleware/auth.middleware.js";

import {
    createAccountController,
    getAccountsController,
    getAccountController,
    getBalanceController
} from "./account.controller.js";

const router = Router();

router.use(authMiddleware);

router.post("/", createAccountController);
router.get("/", getAccountsController);
router.get("/:id", getAccountController);
router.get("/:id/balance", getBalanceController)

export default router;