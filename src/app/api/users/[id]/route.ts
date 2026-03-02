import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest } from '@/lib/rbac';
import { apiError, apiSuccess, apiUnauthorized } from '@/lib/api-response';

// GET /api/users/:id — Get user profile card data
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) return apiUnauthorized();

        const { id: userId } = await params;

        const user = await prisma.user.findFirst({
            where: { id: userId, workspaceId: authUser.workspaceId },
            select: {
                id: true,
                displayName: true,
                email: true,
                avatarUrl: true,
                phone: true,
                status: true,
                createdAt: true,
            },
        });

        if (!user) return apiError('User not found', 404);

        // Get membership info (role + department)
        const membership = await prisma.membership.findFirst({
            where: { userId, workspaceId: authUser.workspaceId },
            include: {
                department: { select: { name: true } },
            },
        });

        return apiSuccess({
            ...user,
            role: membership?.role || 'EMPLOYEE',
            department: membership?.department?.name || null,
        });
    } catch (error) {
        console.error('[Users/Profile] Error:', error);
        return apiError('Internal server error', 500);
    }
}
