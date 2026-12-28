import { findAuditLogsByUser } from "./audit.repository.js";

export async function listAuditLogsService(
    userId: string,
    page: number,
    limit: number
) {
    const offset = (page - 1) * limit

    const { logs, total } = await findAuditLogsByUser(
        userId,
        limit,
        offset
    )

    return {
        logs,
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
            hasMore: offset + logs.length < total
        }
    }
}