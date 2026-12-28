export type RiskDecision = "ALLOW" | "REVIEW" | "BLOCK";

export interface RiskAssessmentInput {
    amount: number;
    currency: string;
}

export interface RiskFactor {
    rule: string;
    points: number;
    description: string;
}

export interface RiskAssessmentResult {
    riskScore: number;
    decision: RiskDecision;
    riskFactors: RiskFactor[];
}