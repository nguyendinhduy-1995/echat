import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest } from '@/lib/rbac';
import { apiError, apiSuccess, apiUnauthorized, apiForbidden, parsePagination, paginatedResponse } from '@/lib/api-response';

// GET /api/admin/audit — List audit logs
export async function GET(req: NextRequest) {
    const user = await authenticateRequest(req);
    if (!user) return apiUnauthorized();
    if (user.role !== 'ORG_ADMIN') return apiForbidden();

    const { searchParams } = new URL(req.url);
    const pagination = parsePagination(searchParams);
    const action = searchParams.get('action') || undefined;
    const entityType = searchParams.get('entityType') || undefined;
    const actorId = searchParams.get('actorId') || undefined;
    const from = searchParams.get('from');
    const to = searchParams.get('to');

    const where: any = {
        workspaceId: user.workspaceId,
        ...(action ? { action: { contains: action } } : {}),
        ...(entityType ? { entityType } : {}),
        ...(actorId ? { actorId } : {}),
        ...(from || to ? {
            createdAt: {
                ...(from ? { gte: new Date(from) } : {}),
                ...(to ? { lte: new Date(to) } : {}),
            },
        } : {}),
    };

    const [logs, total] = await Promise.all([
        prisma.auditLog.findMany({
            where,
            include: {
                actor: { select: { id: true, email: true, displayName: true } },
            },
            skip: pagination.skip,
            take: pagination.limit,
            orderBy: { createdAt: 'desc' },
        }),
        prisma.auditLog.count({ where }),
    ]);

    return apiSuccess(paginatedResponse(logs, total, pagination));
}
