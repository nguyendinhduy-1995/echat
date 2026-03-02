import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest, apiSuccess, apiError } from '@/lib/api-utils';

// GET /api/departments/[id] — Get department details with all members
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const authUser = await authenticateRequest(request);
    if (!authUser) return apiError('Unauthorized', 401);

    const { id } = await params;

    try {
        const department = await prisma.department.findFirst({
            where: { id, workspaceId: authUser.workspaceId },
            include: {
                memberships: {
                    where: { status: 'ACTIVE' },
                    include: {
                        user: {
                            select: {
                                id: true,
                                displayName: true,
                                email: true,
                                avatarUrl: true,
                                phone: true,
                            },
                        },
                    },
                    orderBy: { user: { displayName: 'asc' } },
                },
            },
        });

        if (!department) return apiError('Not found', 404);

        return apiSuccess({
            id: department.id,
            name: department.name,
            members: department.memberships.map(m => ({
                id: m.user.id,
                displayName: m.user.displayName,
                email: m.user.email,
                avatarUrl: m.user.avatarUrl,
                phone: m.user.phone,
                role: m.role,
            })),
        });
    } catch (error) {
        console.error('[Department Detail] Error:', error);
        return apiError('Internal error', 500);
    }
}
