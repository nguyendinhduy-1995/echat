import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest } from '@/lib/rbac';
import { logAudit, getClientIp, getUserAgent } from '@/lib/audit';
import { apiError, apiSuccess, apiUnauthorized, apiForbidden } from '@/lib/api-response';

// GET /api/workspace — Get workspace info
export async function GET(req: NextRequest) {
    const user = await authenticateRequest(req);
    if (!user) return apiUnauthorized();

    const workspace = await prisma.workspace.findUnique({
        where: { id: user.workspaceId },
        include: {
            _count: { select: { users: true, departments: true } },
        },
    });

    if (!workspace) return apiError('Workspace not found', 404);

    return apiSuccess({
        id: workspace.id,
        name: workspace.name,
        domain: workspace.domain,
        logoUrl: workspace.logoUrl,
        userCount: workspace._count.users,
        departmentCount: workspace._count.departments,
        createdAt: workspace.createdAt,
    });
}

// PATCH /api/workspace — Update workspace (ORG_ADMIN only)
export async function PATCH(req: NextRequest) {
    const user = await authenticateRequest(req);
    if (!user) return apiUnauthorized();
    if (user.role !== 'ORG_ADMIN') return apiForbidden();

    const body = await req.json();
    const { name, domain, logoUrl } = body;

    const updated = await prisma.workspace.update({
        where: { id: user.workspaceId },
        data: {
            ...(name !== undefined ? { name } : {}),
            ...(domain !== undefined ? { domain } : {}),
            ...(logoUrl !== undefined ? { logoUrl } : {}),
        },
    });

    await logAudit({
        workspaceId: user.workspaceId,
        actorId: user.userId,
        action: 'workspace.update',
        entityType: 'Workspace',
        entityId: user.workspaceId,
        meta: body,
        ipAddress: getClientIp(req),
        userAgent: getUserAgent(req),
    });

    return apiSuccess(updated);
}
