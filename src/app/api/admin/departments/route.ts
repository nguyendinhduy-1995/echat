import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest } from '@/lib/rbac';
import { logAudit, getClientIp, getUserAgent } from '@/lib/audit';
import { apiError, apiSuccess, apiCreated, apiUnauthorized, apiForbidden } from '@/lib/api-response';

// GET /api/admin/departments — List departments
export async function GET(req: NextRequest) {
    const user = await authenticateRequest(req);
    if (!user) return apiUnauthorized();

    const departments = await prisma.department.findMany({
        where: { workspaceId: user.workspaceId },
        include: {
            _count: { select: { memberships: true } },
        },
        orderBy: { name: 'asc' },
    });

    const result = departments.map(d => ({
        id: d.id,
        name: d.name,
        description: d.description,
        memberCount: d._count.memberships,
        createdAt: d.createdAt,
    }));

    return apiSuccess(result);
}

// POST /api/admin/departments — Create department
export async function POST(req: NextRequest) {
    const user = await authenticateRequest(req);
    if (!user) return apiUnauthorized();
    if (user.role !== 'ORG_ADMIN' && user.role !== 'MANAGER') return apiForbidden();

    try {
        const body = await req.json();
        const { name, description } = body;

        if (!name) return apiError('Department name is required', 400);

        const existing = await prisma.department.findFirst({
            where: { workspaceId: user.workspaceId, name },
        });
        if (existing) return apiError('Department with this name already exists', 409);

        const dept = await prisma.department.create({
            data: {
                workspaceId: user.workspaceId,
                name,
                description: description || null,
            },
        });

        await logAudit({
            workspaceId: user.workspaceId,
            actorId: user.userId,
            action: 'department.create',
            entityType: 'Department',
            entityId: dept.id,
            meta: { name },
            ipAddress: getClientIp(req),
            userAgent: getUserAgent(req),
        });

        return apiCreated(dept);
    } catch (error) {
        console.error('[Admin/Departments] Create error:', error);
        return apiError('Internal server error', 500);
    }
}
