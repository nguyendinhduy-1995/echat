import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest, apiError } from '@/lib/api-utils';

// GET /api/export/tasks — Export tasks as CSV
export async function GET(request: NextRequest) {
    const authUser = await authenticateRequest(request);
    if (!authUser) return apiError('Unauthorized', 401);

    // Check admin
    const membership = await prisma.membership.findUnique({
        where: { workspaceId_userId: { workspaceId: authUser.workspaceId, userId: authUser.userId } },
    });
    if (!membership || !['ORG_ADMIN', 'MANAGER'].includes(membership.role)) {
        return apiError('Admin access required', 403);
    }

    const type = request.nextUrl.searchParams.get('type') || 'tasks';

    if (type === 'tasks') {
        const tasks = await prisma.task.findMany({
            where: { workspaceId: authUser.workspaceId },
            orderBy: { createdAt: 'desc' },
            take: 1000,
        });

        const userIds = [...new Set(tasks.flatMap(t => [t.assigneeId, t.assignerId]))];
        const users = await prisma.user.findMany({
            where: { id: { in: userIds } },
            select: { id: true, displayName: true },
        });
        const um = Object.fromEntries(users.map(u => [u.id, u.displayName]));

        const header = 'STT,Tiêu đề,Trạng thái,Ưu tiên,Người giao,Người nhận,Deadline,Ngày tạo\n';
        const rows = tasks.map((t, i) =>
            `${i + 1},"${t.title.replace(/"/g, '""')}",${t.status},${t.priority},"${um[t.assignerId] || ''}","${um[t.assigneeId] || ''}",${new Date(t.deadline).toLocaleDateString('vi-VN')},${new Date(t.createdAt).toLocaleDateString('vi-VN')}`
        ).join('\n');

        return new NextResponse('\uFEFF' + header + rows, {
            headers: {
                'Content-Type': 'text/csv; charset=utf-8',
                'Content-Disposition': `attachment; filename="tasks_${new Date().toISOString().split('T')[0]}.csv"`,
            },
        });
    }

    if (type === 'support') {
        const reqs = await prisma.supportRequest.findMany({
            where: { workspaceId: authUser.workspaceId },
            orderBy: { createdAt: 'desc' },
            take: 1000,
        });

        const userIds = [...new Set(reqs.flatMap(r => [r.requesterId, r.handlerId].filter(Boolean) as string[]))];
        const users = await prisma.user.findMany({
            where: { id: { in: userIds } },
            select: { id: true, displayName: true },
        });
        const um = Object.fromEntries(users.map(u => [u.id, u.displayName]));

        const header = 'STT,Tiêu đề,Danh mục,Mức độ,Trạng thái,Người yêu cầu,Ngày tạo\n';
        const rows = reqs.map((r, i) =>
            `${i + 1},"${r.title.replace(/"/g, '""')}",${r.category},${r.urgency},${r.status},"${um[r.requesterId] || ''}",${new Date(r.createdAt).toLocaleDateString('vi-VN')}`
        ).join('\n');

        return new NextResponse('\uFEFF' + header + rows, {
            headers: {
                'Content-Type': 'text/csv; charset=utf-8',
                'Content-Disposition': `attachment; filename="support_${new Date().toISOString().split('T')[0]}.csv"`,
            },
        });
    }

    if (type === 'users') {
        const memberships = await prisma.membership.findMany({
            where: { workspaceId: authUser.workspaceId },
            include: {
                user: { select: { displayName: true, email: true, phone: true, status: true, createdAt: true } },
                department: { select: { name: true } },
            },
        });

        const header = 'STT,Họ tên,Email,SĐT,Vai trò,Phòng ban,Trạng thái,Ngày tham gia\n';
        const rows = memberships.map((m, i) =>
            `${i + 1},"${m.user.displayName}","${m.user.email}","${m.user.phone || ''}",${m.role},"${m.department?.name || ''}",${m.user.status},${new Date(m.joinedAt).toLocaleDateString('vi-VN')}`
        ).join('\n');

        return new NextResponse('\uFEFF' + header + rows, {
            headers: {
                'Content-Type': 'text/csv; charset=utf-8',
                'Content-Disposition': `attachment; filename="users_${new Date().toISOString().split('T')[0]}.csv"`,
            },
        });
    }

    return apiError('Invalid type. Use: tasks, support, users', 400);
}
