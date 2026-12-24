
import { ApiError } from "../../utils/app-error.js";
import {
    createAccount,
    findAccountsByUserId,
    findAccountById,
    findAccountBalance,
} from "./account.repository.js";

import type { CreateAccountInput } from "./account.schema.js";

export async function createUserAccount(
    userId: string,
    input: CreateAccountInput
) {
    const account = await createAccount({
        userId,
        currency: input.currency,
    });

    return account;
}

export async function getUserAccounts(userId: string) {
    const account = await findAccountsByUserId(userId);
    if (!account) {
        throw new ApiError(404, "Account not found");
    }
    return account
}

export async function getUserAccount(
    accountId: string,
    userId: string
) {
    const account = await findAccountById(accountId, userId);

    if (!account) {
        throw new ApiError(404, "Account not found");
    }
    return account;
}

export async function getBalance(accountId: string,userId : string) {

    const account = await findAccountById(accountId, userId);
    if (!account) {
        throw new ApiError(404, "Account not found");
    }

    const balance = await findAccountBalance(accountId);
    return {
        accountId: account.id,
        currency: account.currency.trim(),
        balance,
    }
}

