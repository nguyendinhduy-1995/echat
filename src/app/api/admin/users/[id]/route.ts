import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest } from '@/lib/rbac';
import { logAudit, getClientIp, getUserAgent } from '@/lib/audit';
import { apiError, apiSuccess, apiUnauthorized, apiForbidden, apiNotFound } from '@/lib/api-response';

// PATCH /api/admin/users/:id — Update user
export async function PATCH(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const authUser = await authenticateRequest(req);
    if (!authUser) return apiUnauthorized();
    if (authUser.role !== 'ORG_ADMIN') return apiForbidden();

    const { id } = await params;

    try {
        const body = await req.json();
        const { displayName, phone, status, role, departmentId } = body;

        const targetUser = await prisma.user.findFirst({
            where: { id, workspaceId: authUser.workspaceId },
            include: { memberships: { where: { workspaceId: authUser.workspaceId }, take: 1 } },
        });

        if (!targetUser) return apiNotFound('User not found');

        // Prevent self-demotion
        if (id === authUser.userId && role && role !== 'ORG_ADMIN') {
            return apiError('Cannot change your own role', 400);
        }

        // Update user fields
        const updatedUser = await prisma.user.update({
            where: { id },
            data: {
                ...(displayName !== undefined ? { displayName } : {}),
                ...(phone !== undefined ? { phone } : {}),
                ...(status !== undefined ? { status } : {}),
            },
        });

        // Update membership if role or department changed
        const membership = targetUser.memberships[0];
        if (membership && (role !== undefined || departmentId !== undefined)) {
            await prisma.membership.update({
                where: { id: membership.id },
                data: {
                    ...(role !== undefined ? { role } : {}),
                    ...(departmentId !== undefined ? { departmentId } : {}),
                },
            });
        }

        await logAudit({
            workspaceId: authUser.workspaceId,
            actorId: authUser.userId,
            action: 'user.update',
            entityType: 'User',
            entityId: id,
            meta: { changes: body },
            ipAddress: getClientIp(req),
            userAgent: getUserAgent(req),
        });

        return apiSuccess({ id: updatedUser.id, message: 'User updated' });
    } catch (error) {
        console.error('[Admin/Users] Update error:', error);
        return apiError('Internal server error', 500);
    }
}

// DELETE /api/admin/users/:id — Soft delete user
export async function DELETE(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const authUser = await authenticateRequest(req);
    if (!authUser) return apiUnauthorized();
    if (authUser.role !== 'ORG_ADMIN') return apiForbidden();

    const { id } = await params;

    if (id === authUser.userId) {
        return apiError('Cannot delete your own account', 400);
    }

    const targetUser = await prisma.user.findFirst({
        where: { id, workspaceId: authUser.workspaceId },
    });

    if (!targetUser) return apiNotFound('User not found');

    await prisma.user.update({
        where: { id },
        data: { status: 'DELETED' },
    });

    await prisma.membership.updateMany({
        where: { userId: id, workspaceId: authUser.workspaceId },
        data: { status: 'INACTIVE' },
    });

    await logAudit({
        workspaceId: authUser.workspaceId,
        actorId: authUser.userId,
        action: 'user.delete',
        entityType: 'User',
        entityId: id,
        ipAddress: getClientIp(req),
        userAgent: getUserAgent(req),
    });

    return apiSuccess({ message: 'User deleted' });
}
