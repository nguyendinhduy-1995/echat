import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest } from '@/lib/rbac';
import { apiError, apiSuccess, apiUnauthorized } from '@/lib/api-response';

export async function PATCH(req: NextRequest) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) return apiUnauthorized();

        const body = await req.json();
        const { displayName, phone } = body;

        if (!displayName || displayName.trim().length < 2) {
            return apiError('Tên hiển thị phải có ít nhất 2 ký tự', 400);
        }

        const updated = await prisma.user.update({
            where: { id: authUser.userId },
            data: {
                displayName: displayName.trim(),
                ...(phone !== undefined ? { phone: phone.trim() || null } : {}),
            },
            select: { id: true, displayName: true, phone: true, email: true },
        });

        return apiSuccess(updated);
    } catch (error) {
        console.error('[Auth/Profile] Error:', error);
        return apiError('Internal server error', 500);
    }
}
