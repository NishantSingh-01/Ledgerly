import type { PoolClient } from "pg";

interface CreateAuditLogInput {
    userId: string | null;
    action: string;
    entityType: string;
    entityId: string | null;
    metadata?: Record<string, unknown>;
    ipAddress?: string | null;
}

interface AuditLog {
    id: string;
    user_id: string | null;
    action: string;
    entity_type: string;
    entity_id: string | null;
    metadata: Record<string, unknown>;
    ip_address: string | null;
    created_at: Date;
}

export async function createAuditLog(
    client: PoolClient,
    data: CreateAuditLogInput
): Promise<AuditLog> {
    const result = await client.query<AuditLog>(
        `
        INSERT INTO audit_logs (
            user_id,
            action,
            entity_type,
            entity_id,
            metadata,
            ip_address
        )
        VALUES ($1, $2, $3, $4, $5::jsonb, $6)
        RETURNING *
        `,
        [
            data.userId,
            data.action,
            data.entityType,
            data.entityId,
            JSON.stringify(data.metadata ?? {}),
            data.ipAddress ?? null
        ]
    );

    return result.rows[0];
}