import type { Request, Response, NextFunction } from "express";

import {
    createUserAccount,
    getUserAccounts,
    getUserAccount,
    getBalance,
} from "./account.service.js";

import { createAccountSchema } from "./account.schema.js";
import { ApiError } from "../../utils/app-error.js";

export async function createAccountController(
    req: Request,
    res: Response,
    next: NextFunction
) {
    try {
        if (!req.userId) {
            throw new ApiError(401, "Unauthorized");
        }
        const validation = createAccountSchema.safeParse(req.body);
        if (!validation.success) {
            throw new ApiError(
                400,
                validation.error.issues[0]?.message ?? "Invalid input"
            );
        }

        const account = await createUserAccount(
            req.userId,
            validation.data
        );

        return res.status(201).json({
            success: true,
            message: "Account created successfully",
            data: { account },
        });
    } catch (error) {
        next(error);
    }
}

export async function getAccountsController(
    req: Request,
    res: Response,
    next: NextFunction
) {
    try {
        if (!req.userId) {
            throw new ApiError(401, "Unauthorized");
        }

        const accounts = await getUserAccounts(req.userId);

        return res.status(200).json({
            success: true,
            message: "Accounts fetched successfully",
            data: { accounts },
        });
    } catch (error) {
        next(error);
    }
}

export async function getAccountController(
    req: Request,
    res: Response,
    next: NextFunction
) {
    try {
        if (!req.userId) {
            throw new ApiError(401, "Unauthorized");
        }
        const accountId = req.params.id;
        if (typeof accountId !== "string" || !accountId) {
            throw new ApiError(400, "Account id is required");
        }

        const account = await getUserAccount(
            accountId,
            req.userId
        )
        return res.status(200).json({
            success: true,
            message: "Account fetched successfully",
            data: { account },
        })
    } catch (error) {
        next(error);
    }
}

export async function getBalanceController(
    req: Request,
    res: Response,
    next: NextFunction
) {
    try {
        if (!req.userId) {
            throw new ApiError(401, "Unauthorized");
        }
        const accountId = req.params.id;
        if (typeof accountId !== "string" || !accountId) {
            throw new ApiError(400, "Account id is required");
        }

        const balance = await getBalance(
            accountId,
            req.userId
        )
        return res.status(200).json({
            success: true,
            message: "Balance fetched successfully",
            data: { balance },
        })
    } catch (error) {
        next(error);
    }
}