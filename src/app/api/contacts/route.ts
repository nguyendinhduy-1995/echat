import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest } from '@/lib/rbac';
import { apiSuccess, apiUnauthorized } from '@/lib/api-response';

// GET /api/contacts — Get all users in workspace for starting conversations
export async function GET(req: NextRequest) {
    const user = await authenticateRequest(req);
    if (!user) return apiUnauthorized();

    const { searchParams } = new URL(req.url);
    const search = searchParams.get('search') || '';

    const users = await prisma.user.findMany({
        where: {
            workspaceId: user.workspaceId,
            status: 'ACTIVE',
            id: { not: user.userId },
            ...(search ? {
                OR: [
                    { displayName: { contains: search, mode: 'insensitive' } },
                    { email: { contains: search, mode: 'insensitive' } },
                ],
            } : {}),
        },
        select: {
            id: true,
            displayName: true,
            avatarUrl: true,
            email: true,
            memberships: {
                where: { workspaceId: user.workspaceId, status: 'ACTIVE' },
                select: { role: true, department: { select: { name: true } } },
                take: 1,
            },
        },
        orderBy: { displayName: 'asc' },
        take: 50,
    });

    const result = users.map(u => ({
        id: u.id,
        displayName: u.displayName,
        avatarUrl: u.avatarUrl,
        email: u.email,
        role: u.memberships[0]?.role,
        departmentName: u.memberships[0]?.department?.name,
    }));

    return apiSuccess(result);
}
