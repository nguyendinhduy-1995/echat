import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest, apiSuccess, apiError } from '@/lib/api-utils';

// GET /api/departments — List all departments with member count
export async function GET(request: NextRequest) {
    const authUser = await authenticateRequest(request);
    if (!authUser) return apiError('Unauthorized', 401);

    try {
        const departments = await prisma.department.findMany({
            where: { workspaceId: authUser.workspaceId },
            include: {
                _count: { select: { memberships: true } },
                memberships: {
                    take: 5,
                    where: { status: 'ACTIVE' },
                    include: {
                        user: {
                            select: {
                                id: true,
                                displayName: true,
                                email: true,
                                avatarUrl: true,
                            },
                        },
                    },
                },
            },
            orderBy: { name: 'asc' },
        });

        return apiSuccess(departments.map(d => ({
            id: d.id,
            name: d.name,
            memberCount: d._count.memberships,
            members: d.memberships.map(m => ({
                id: m.user.id,
                displayName: m.user.displayName,
                email: m.user.email,
                avatarUrl: m.user.avatarUrl,
                role: m.role,
            })),
        })));
    } catch (error) {
        console.error('[Departments] Error:', error);
        return apiError('Internal error', 500);
    }
}
