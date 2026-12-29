import type { PoolClient } from "pg";

import type {
    RiskAssessmentResult
} from "./risk.types.js";
import { pool } from "../../config/database.js";

interface RiskAssessmentRecord {
    id: string;
    transfer_id: string;
    risk_score: number;
    decision: string;
    risk_factors: unknown;
    review_status: string | null;
    created_at: Date;
}

export async function createRiskAssessment(
    client: PoolClient,
    transferId: string,
    assessment: RiskAssessmentResult
): Promise<RiskAssessmentRecord> {

    const reviewStatus =assessment.decision === "REVIEW" ? "PENDING": null
        
    const result = await client.query<RiskAssessmentRecord>(
        `
        INSERT INTO risk_assessments (
            transfer_id,
            risk_score,
            decision,
            risk_factors,
            review_status
        )
        VALUES ($1, $2, $3, $4::jsonb, $5)
        RETURNING *
        `,
        [
            transferId,
            assessment.riskScore,
            assessment.decision,
            JSON.stringify(assessment.riskFactors),
            reviewStatus
        ]
    );

    return result.rows[0];
}

export async function findPendingRiskAssessments(
    limit: number,
    offset: number
) {
    const result = await pool.query(
        `
        SELECT
            ra.id AS risk_assessment_id,
            ra.transfer_id,
            ra.risk_score,
            ra.decision,
            ra.risk_factors,
            ra.review_status,
            ra.created_at,

            t.amount,
            t.currency,
            t.status AS transfer_status,

            json_build_object(
                'id', sender.id,
                'userId', sender.user_id
            ) AS sender,

            json_build_object(
                'id', receiver.id,
                'userId', receiver.user_id
            ) AS receiver

        FROM risk_assessments ra

        JOIN transfers t
            ON t.id = ra.transfer_id

        JOIN accounts sender
            ON sender.id = t.from_account

        JOIN accounts receiver
            ON receiver.id = t.to_account

        WHERE ra.decision = 'REVIEW'
          AND ra.review_status = 'PENDING'

        ORDER BY ra.created_at ASC, ra.id ASC

        LIMIT $1
        OFFSET $2
        `,
        [limit, offset]
    );

    return result.rows;
}
export async function countPendingRiskAssessments() {
    const result = await pool.query<{ total: string }>(
        `
        SELECT COUNT(*) AS total
        FROM risk_assessments
        WHERE decision = 'REVIEW'
          AND review_status = 'PENDING'
        `
    );

    return Number(result.rows[0].total);
}