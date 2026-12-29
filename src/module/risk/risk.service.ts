import type { PoolClient } from "pg";

import { pool } from "../../config/database.js";
import { ApiError } from "../../utils/app-error.js";
import { createAuditLog } from "../audit/audit.repository.js";
import { findPendingRiskAssessments, countPendingRiskAssessments } from "./risk.repository.js";


export async function approveRiskAssessment(
    transferId: string,
    adminUserId: string
) {
    const client: PoolClient = await pool.connect();

    try {
        await client.query("BEGIN");

        const transferResult = await client.query(
            `
            SELECT *
            FROM transfers
            WHERE id = $1
            FOR UPDATE
            `,
            [transferId]
        );
        const transfer = transferResult.rows[0];
        if (!transfer) {
            throw new ApiError(404, "Transfer not found");
        }
        if (transfer.status !== "PENDING") {
            throw new ApiError(409, "Transfer is not pending");
        }


        const assessmentResult = await client.query(
            `
            SELECT *
            FROM risk_assessments
            WHERE transfer_id = $1
            FOR UPDATE
            `,
            [transferId]
        );
        const assessment = assessmentResult.rows[0];
        if (
            !assessment ||
            assessment.decision !== "REVIEW" ||
            assessment.review_status !== "PENDING"
        ) {
            throw new ApiError(
                409,
                "Transfer is not awaiting risk review"
            );
        }


        const holdResult = await client.query(
            `
            SELECT *
            FROM account_holds
            WHERE transfer_id = $1
              AND status = 'ACTIVE'
            FOR UPDATE
            `,
            [transferId]
        );
        const hold = holdResult.rows[0];
        if (!hold) {
            throw new ApiError(409, "Active fund hold not found")
        }
        if (hold.account_id !== transfer.from_account || BigInt(hold.amount) !== BigInt(transfer.amount)) {
            throw new ApiError(
                409,
                "Fund hold does not match transfer"
            );
        }

        const accountsResult = await client.query(
            `
            SELECT id
            FROM accounts
            WHERE id = ANY($1::uuid[])
            ORDER BY id
            FOR UPDATE
            `,
            [[transfer.from_account, transfer.to_account]]
        )
        if (accountsResult.rows.length !== 2) {
            throw new ApiError(404, "Transfer accounts not found");
        }

        //Capture hold
        const capturedHold = await client.query(
            `
            UPDATE account_holds
            SET
                status = 'CAPTURED',
                resolved_at = NOW()
            WHERE id = $1
              AND status = 'ACTIVE'
            RETURNING id
            `,
            [hold.id]
        )
        if (capturedHold.rowCount !== 1) {
            throw new ApiError(409, "Could not capture fund hold");
        }


        await client.query(
            `
            INSERT INTO ledger_entries (
                transfer_id,
                account_id,
                direction,
                amount,
                sequence_number
            )
            VALUES
                ($1, $2, 'DEBIT', $3, 1),
                ($1, $4, 'CREDIT', $3, 2)
            `,
            [
                transfer.id,
                transfer.from_account,
                transfer.amount,
                transfer.to_account
            ]
        );

        const postedTransfer = await client.query(
            `
            UPDATE transfers
            SET status = 'POSTED'
            WHERE id = $1
              AND status = 'PENDING'
            RETURNING id
            `,
            [transferId]
        )
        if (postedTransfer.rowCount !== 1) {
            throw new ApiError(409, "Could not post transfer");
        }

        const approvedAssessment = await client.query(
            `
            UPDATE risk_assessments
            SET
                review_status = 'APPROVED',
                reviewed_by = $2,
                reviewed_at = NOW()
            WHERE transfer_id = $1
              AND review_status = 'PENDING'
            RETURNING id
            `,
            [transferId, adminUserId]
        )
        if (approvedAssessment.rowCount !== 1) {
            throw new ApiError(
                409,
                "Could not approve risk assessment"
            )
        }

        await createAuditLog(client, {
            userId: adminUserId,
            action: "TRANSFER_APPROVED",
            entityType: "TRANSFER",
            entityId: transferId,
            metadata: {
                riskAssessmentId: assessment.id,
                holdId: hold.id,
                riskScore: assessment.risk_score,
                amount: transfer.amount,
                currency: transfer.currency
            }
        });

        await client.query("COMMIT");

        return {
            transferId,
            status: "POSTED",
            riskDecision: "APPROVED",
            message: "Transfer approved successfully"
        };

    } catch (error) {
        await client.query("ROLLBACK");
        throw error;

    } finally {
        client.release();
    }
}

export async function rejectRiskAssessment(
    transferId: string,
    adminUserId: string,
    reason: string
) {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");


        const transferResult = await client.query(
            `
            SELECT *
            FROM transfers
            WHERE id = $1
            FOR UPDATE
            `,
            [transferId]
        )
        const transfer = transferResult.rows[0];
        if (!transfer) {
            throw new ApiError(404, "Transfer not found");
        }
        if (transfer.status !== "PENDING") {
            throw new ApiError(409, "Transfer is not pending");
        }

        const assessmentResult = await client.query(
            `
            SELECT *
            FROM risk_assessments
            WHERE transfer_id = $1
            FOR UPDATE
            `,
            [transferId]
        )
        const assessment = assessmentResult.rows[0];
        if (
            !assessment ||
            assessment.decision !== "REVIEW" ||
            assessment.review_status !== "PENDING"
        ) {
            throw new ApiError(
                409,
                "Transfer is not awaiting risk review"
            );
        }

        const accountResult = await client.query(
            `
            SELECT id
            FROM accounts
            WHERE id = $1
            FOR UPDATE
            `,
            [transfer.from_account]
        );
        if (!accountResult.rows[0]) {
            throw new ApiError(404, "Sender account not found");
        }

        const holdResult = await client.query(
            `
            SELECT *
            FROM account_holds
            WHERE transfer_id = $1
              AND status = 'ACTIVE'
            FOR UPDATE
            `,
            [transferId]
        );
        const hold = holdResult.rows[0];
        if (!hold) {
            throw new ApiError(409, "Active fund hold not found");
        }
        if (
            hold.account_id !== transfer.from_account ||
            BigInt(hold.amount) !== BigInt(transfer.amount)
        ) {
            throw new ApiError(
                409,
                "Fund hold does not match transfer"
            );
        }

        // 5. Release hold
        const releasedHold = await client.query(
            `
            UPDATE account_holds
            SET
                status = 'RELEASED',
                resolved_at = NOW()
            WHERE id = $1
              AND status = 'ACTIVE'
            RETURNING id
            `,
            [hold.id]
        );
        if (releasedHold.rowCount !== 1) {
            throw new ApiError(409, "Could not release fund hold");
        }


        const failedTransfer = await client.query(
            `
            UPDATE transfers
            SET status = 'FAILED'
            WHERE id = $1
              AND status = 'PENDING'
            RETURNING id
            `,
            [transferId]
        )
        if (failedTransfer.rowCount !== 1) {
            throw new ApiError(409, "Could not reject transfer");
        }


        const rejectedAssessment = await client.query(
            `
            UPDATE risk_assessments
            SET
                review_status = 'REJECTED',
                reviewed_by = $2,
                reviewed_at = NOW()
            WHERE transfer_id = $1
              AND review_status = 'PENDING'
            RETURNING id
            `,
            [transferId, adminUserId]
        );

        if (rejectedAssessment.rowCount !== 1) {
            throw new ApiError(
                409,
                "Could not reject risk assessment"
            );
        }

        await createAuditLog(client, {
            userId: adminUserId,
            action: "TRANSFER_REJECTED",
            entityType: "TRANSFER",
            entityId: transferId,
            metadata: {
                riskAssessmentId: assessment.id,
                holdId: hold.id,
                riskScore: assessment.risk_score,
                amount: transfer.amount,
                currency: transfer.currency,
                reason
            }
        });

        await client.query("COMMIT");

        return {
            transferId,
            status: "FAILED",
            riskDecision: "REJECTED",
            message: "Transfer rejected successfully"
        };

    } catch (error) {
        await client.query("ROLLBACK");
        throw error;

    } finally {
        client.release();
    }
}

export async function getPendingRiskService(
    page: number,
    limit: number
) {
    const offset = (page - 1) * limit;

    const [assessments, total] = await Promise.all(
        [
            findPendingRiskAssessments(limit, offset),
            countPendingRiskAssessments()
        ]
    );

    return {
        assessments,
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
            hasMore: offset + assessments.length < total
        }
    };
}