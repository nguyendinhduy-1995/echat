import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { hashPassword } from '@/lib/auth';
import { authenticateRequest } from '@/lib/rbac';
import { logAudit, getClientIp, getUserAgent } from '@/lib/audit';
import { apiError, apiSuccess, apiUnauthorized, apiForbidden, apiNotFound } from '@/lib/api-response';

// POST /api/admin/users/:id/reset-password
export async function POST(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const authUser = await authenticateRequest(req);
    if (!authUser) return apiUnauthorized();
    if (authUser.role !== 'ORG_ADMIN') return apiForbidden();

    const { id } = await params;

    const targetUser = await prisma.user.findFirst({
        where: { id, workspaceId: authUser.workspaceId },
    });

    if (!targetUser) return apiNotFound('User not found');

    const body = await req.json();
    const newPassword = body.newPassword || 'Echat@2026';

    if (newPassword.length < 8) {
        return apiError('Password must be at least 8 characters', 400);
    }

    const newHash = await hashPassword(newPassword);
    await prisma.user.update({
        where: { id },
        data: { passwordHash: newHash },
    });

    await logAudit({
        workspaceId: authUser.workspaceId,
        actorId: authUser.userId,
        action: 'user.reset_password',
        entityType: 'User',
        entityId: id,
        ipAddress: getClientIp(req),
        userAgent: getUserAgent(req),
    });

    return apiSuccess({ message: 'Password reset successfully' });
}
