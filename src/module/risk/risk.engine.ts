import type {
    RiskAssessmentInput,
    RiskAssessmentResult,
    RiskFactor
} from "./risk.types.js";

export function calculateRisk(
    input: RiskAssessmentInput
): RiskAssessmentResult {

    const riskFactors: RiskFactor[] = [];

    let riskScore = 0;

    if (input.currency === "INR" && input.amount >= 10000000) {
        riskFactors.push({
            rule: "HIGH_TRANSFER_AMOUNT",
            points: 60,
            description: "Transfer amount exceeds ₹1,00,000"
        });

        riskScore += 60;
    }

    if (input.currency === "INR" && input.amount >= 100000000) {
        riskFactors.push({
            rule: "VERY_HIGH_TRANSFER_AMOUNT",
            points: 30,
            description: "Transfer amount exceeds ₹10,00,000"
        });

        riskScore += 30;
    }

    riskScore = Math.min(riskScore, 100);

    let decision: "ALLOW" | "REVIEW" | "BLOCK";

    if (riskScore >= 85) {
        decision = "BLOCK";
    } else if (riskScore >= 60) {
        decision = "REVIEW";
    } else {
        decision = "ALLOW";
    }

    return {
        riskScore,
        decision,
        riskFactors
    };
}