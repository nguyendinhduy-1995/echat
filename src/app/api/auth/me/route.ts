import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest } from '@/lib/rbac';
import { apiError, apiSuccess, apiUnauthorized } from '@/lib/api-response';

export async function GET(req: NextRequest) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) {
            return apiUnauthorized();
        }

        const user = await prisma.user.findUnique({
            where: { id: authUser.userId },
            include: {
                memberships: {
                    where: { workspaceId: authUser.workspaceId, status: 'ACTIVE' },
                    include: { department: true },
                    take: 1,
                },
                workspace: true,
            },
        });

        if (!user || user.status !== 'ACTIVE') {
            return apiError('Account is not active', 403);
        }

        const membership = user.memberships[0];

        return apiSuccess({
            id: user.id,
            email: user.email,
            displayName: user.displayName,
            avatarUrl: user.avatarUrl,
            phone: user.phone,
            status: user.status,
            role: membership?.role || 'EMPLOYEE',
            departmentId: membership?.departmentId,
            departmentName: membership?.department?.name,
            workspace: {
                id: user.workspace.id,
                name: user.workspace.name,
                domain: user.workspace.domain,
                logoUrl: user.workspace.logoUrl,
            },
        });
    } catch (error) {
        console.error('[Auth/Me] Error:', error);
        return apiError('Internal server error', 500);
    }
}
