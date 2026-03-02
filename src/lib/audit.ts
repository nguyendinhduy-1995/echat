import prisma from './prisma';

interface AuditLogInput {
    workspaceId: string;
    actorId?: string | null;
    action: string;
    entityType: string;
    entityId?: string | null;
    meta?: Record<string, unknown> | null;
    ipAddress?: string | null;
    userAgent?: string | null;
}

export async function logAudit(input: AuditLogInput): Promise<void> {
    try {
        await prisma.auditLog.create({
            data: {
                workspaceId: input.workspaceId,
                actorId: input.actorId,
                action: input.action,
                entityType: input.entityType,
                entityId: input.entityId,
                meta: (input.meta ?? undefined) as any,
                ipAddress: input.ipAddress,
                userAgent: input.userAgent,
            },
        });
    } catch (error) {
        // Audit logging should never break the main flow
        console.error('[AuditLog] Failed to write audit log:', error);
    }
}

// ---- Helper to extract IP from request ----
export function getClientIp(req: Request): string | null {
    const forwarded = (req.headers as any).get?.('x-forwarded-for');
    if (forwarded) {
        return typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : null;
    }
    const realIp = (req.headers as any).get?.('x-real-ip');
    return realIp || null;
}

export function getUserAgent(req: Request): string | null {
    return (req.headers as any).get?.('user-agent') || null;
}
