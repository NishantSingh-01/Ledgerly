const API_URL = "http://localhost:2000/api/v1/transfer";

const token = process.env.JWT_TOKEN;

if (!token) {
    throw new Error("JWT_TOKEN environment variable is required");
}

const payload = {
    fromAccountId: "2c5ccb1d-94a4-48e7-a01e-de2edea3f955",
    toAccountId: "8649709b-7d49-441d-b126-0130f58baa15",
    amount: 1000,
    currency: "INR"
};

const idempotencyKey = "concurrency-test-001";

async function sendTransfer(requestNumber) {
    const response = await fetch(API_URL, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
            "Idempotency-Key": idempotencyKey
        },
        body: JSON.stringify(payload)
    });

    const data = await response.json();

    return {
        request: requestNumber,
        status: response.status,
        transferId:
            data.data?.transferId ??
            data.data?.id ??
            null,
        message: data.message
    };
}

async function main() {
    console.log("Sending 5 concurrent transfer requests...\n");

    const results = await Promise.all(
        Array.from({ length: 5 }, (_, i) =>
            sendTransfer(i + 1)
        )
    );

    console.table(results);

    const transferIds = new Set(
        results
            .map(result => result.transferId)
            .filter(Boolean)
    );

    console.log("\nUnique transfer IDs:", transferIds.size);

    if (transferIds.size === 1) {
        console.log("SUCCESS: All requests returned the same transfer.");
    } else {
        console.log("CHECK FAILED: Investigate the returned transfer IDs.");
    }
}

main().catch(console.error);