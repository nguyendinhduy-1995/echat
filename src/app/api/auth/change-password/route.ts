import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { hashPassword, verifyPassword } from '@/lib/auth';
import { authenticateRequest } from '@/lib/rbac';
import { logAudit, getClientIp, getUserAgent } from '@/lib/audit';
import { apiError, apiSuccess, apiUnauthorized } from '@/lib/api-response';

export async function POST(req: NextRequest) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) {
            return apiUnauthorized();
        }

        const body = await req.json();
        const { currentPassword, newPassword } = body;

        if (!currentPassword || !newPassword) {
            return apiError('Current password and new password are required', 400);
        }

        if (newPassword.length < 8) {
            return apiError('New password must be at least 8 characters', 400);
        }

        const user = await prisma.user.findUnique({
            where: { id: authUser.userId },
        });

        if (!user) {
            return apiUnauthorized();
        }

        const isValid = await verifyPassword(currentPassword, user.passwordHash);
        if (!isValid) {
            return apiError('Current password is incorrect', 400);
        }

        const newHash = await hashPassword(newPassword);
        await prisma.user.update({
            where: { id: authUser.userId },
            data: { passwordHash: newHash },
        });

        await logAudit({
            workspaceId: authUser.workspaceId,
            actorId: authUser.userId,
            action: 'auth.change_password',
            entityType: 'User',
            entityId: authUser.userId,
            ipAddress: getClientIp(req),
            userAgent: getUserAgent(req),
        });

        return apiSuccess({ message: 'Password changed successfully' });
    } catch (error) {
        console.error('[Auth/ChangePassword] Error:', error);
        return apiError('Internal server error', 500);
    }
}
