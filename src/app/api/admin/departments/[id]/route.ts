import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest } from '@/lib/rbac';
import { logAudit, getClientIp, getUserAgent } from '@/lib/audit';
import { apiError, apiSuccess, apiUnauthorized, apiForbidden, apiNotFound } from '@/lib/api-response';

// PATCH /api/admin/departments/:id
export async function PATCH(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const user = await authenticateRequest(req);
    if (!user) return apiUnauthorized();
    if (user.role !== 'ORG_ADMIN' && user.role !== 'MANAGER') return apiForbidden();

    const { id } = await params;
    const body = await req.json();
    const { name, description } = body;

    const dept = await prisma.department.findFirst({
        where: { id, workspaceId: user.workspaceId },
    });
    if (!dept) return apiNotFound('Department not found');

    const updated = await prisma.department.update({
        where: { id },
        data: {
            ...(name !== undefined ? { name } : {}),
            ...(description !== undefined ? { description } : {}),
        },
    });

    await logAudit({
        workspaceId: user.workspaceId,
        actorId: user.userId,
        action: 'department.update',
        entityType: 'Department',
        entityId: id,
        meta: body,
        ipAddress: getClientIp(req),
        userAgent: getUserAgent(req),
    });

    return apiSuccess(updated);
}

// DELETE /api/admin/departments/:id
export async function DELETE(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const user = await authenticateRequest(req);
    if (!user) return apiUnauthorized();
    if (user.role !== 'ORG_ADMIN') return apiForbidden();

    const { id } = await params;

    const dept = await prisma.department.findFirst({
        where: { id, workspaceId: user.workspaceId },
    });
    if (!dept) return apiNotFound('Department not found');

    // Remove department from memberships
    await prisma.membership.updateMany({
        where: { departmentId: id },
        data: { departmentId: null },
    });

    await prisma.department.delete({ where: { id } });

    await logAudit({
        workspaceId: user.workspaceId,
        actorId: user.userId,
        action: 'department.delete',
        entityType: 'Department',
        entityId: id,
        meta: { name: dept.name },
        ipAddress: getClientIp(req),
        userAgent: getUserAgent(req),
    });

    return apiSuccess({ message: 'Department deleted' });
}
