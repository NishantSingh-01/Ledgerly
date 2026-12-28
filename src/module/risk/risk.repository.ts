import type { PoolClient } from "pg";

import type {
    RiskAssessmentResult
} from "./risk.types.js";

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


