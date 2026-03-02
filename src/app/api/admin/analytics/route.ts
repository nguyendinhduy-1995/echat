import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest, apiSuccess, apiError } from '@/lib/api-utils';

// GET /api/admin/analytics — Dashboard analytics for admins
export async function GET(request: NextRequest) {
    const authUser = await authenticateRequest(request);
    if (!authUser) return apiError('Unauthorized', 401);

    // Check admin role
    const membership = await prisma.membership.findUnique({
        where: { workspaceId_userId: { workspaceId: authUser.workspaceId, userId: authUser.userId } },
    });
    if (!membership || (membership.role !== 'ORG_ADMIN' && membership.role !== 'MANAGER')) {
        return apiError('Forbidden', 403);
    }

    const wId = authUser.workspaceId;

    try {
        // Parallel queries for performance
        const [
            totalUsers,
            activeUsers,
            totalTasks,
            tasksByStatus,
            totalMessages,
            totalConversations,
            totalSupport,
            supportByStatus,
            recentTasks,
            departmentStats,
        ] = await Promise.all([
            // Total users
            prisma.membership.count({ where: { workspaceId: wId, status: 'ACTIVE' } }),
            // Active users (presence in last 7 days)
            (prisma as any).userPresence.count({
                where: {
                    lastSeen: { gte: new Date(Date.now() - 7 * 86400000) },
                    user: { memberships: { some: { workspaceId: wId, status: 'ACTIVE' } } },
                },
            }),
            // Total tasks
            (prisma as any).task.count({ where: { workspaceId: wId } }),
            // Tasks by status
            (prisma as any).task.groupBy({
                by: ['status'],
                where: { workspaceId: wId },
                _count: true,
            }),
            // Total messages (last 30 days)
            prisma.message.count({
                where: {
                    conversation: { workspaceId: wId },
                    createdAt: { gte: new Date(Date.now() - 30 * 86400000) },
                },
            }),
            // Total conversations
            prisma.conversation.count({ where: { workspaceId: wId } }),
            // Total support requests
            (prisma as any).supportRequest.count({ where: { workspaceId: wId } }),
            // Support by status
            (prisma as any).supportRequest.groupBy({
                by: ['status'],
                where: { workspaceId: wId },
                _count: true,
            }),
            // Recent tasks (last 7 days)
            (prisma as any).task.findMany({
                where: { workspaceId: wId, createdAt: { gte: new Date(Date.now() - 7 * 86400000) } },
                select: { id: true, title: true, status: true, createdAt: true },
                orderBy: { createdAt: 'desc' },
                take: 10,
            }),
            // Department stats
            (prisma as any).department.findMany({
                where: { workspaceId: wId },
                include: { _count: { select: { memberships: true } } },
                orderBy: { name: 'asc' },
            }),
        ]);

        // Build task status map
        const taskStatusMap: Record<string, number> = {};
        tasksByStatus.forEach((t: any) => { taskStatusMap[t.status] = t._count; });

        // Build support status map
        const supportStatusMap: Record<string, number> = {};
        supportByStatus.forEach((s: any) => { supportStatusMap[s.status] = s._count; });

        // Messages per day (last 7 days)
        const messagesPerDay: { date: string; count: number }[] = [];
        for (let i = 6; i >= 0; i--) {
            const dayStart = new Date(Date.now() - i * 86400000);
            dayStart.setHours(0, 0, 0, 0);
            const dayEnd = new Date(dayStart);
            dayEnd.setHours(23, 59, 59, 999);
            const count = await prisma.message.count({
                where: {
                    conversation: { workspaceId: wId },
                    createdAt: { gte: dayStart, lte: dayEnd },
                },
            });
            messagesPerDay.push({
                date: dayStart.toLocaleDateString('vi-VN', { weekday: 'short', day: '2-digit', month: '2-digit' }),
                count,
            });
        }

        return apiSuccess({
            users: { total: totalUsers, active7d: activeUsers },
            tasks: {
                total: totalTasks,
                todo: taskStatusMap['TODO'] || 0,
                inProgress: taskStatusMap['IN_PROGRESS'] || 0,
                review: taskStatusMap['REVIEW'] || 0,
                done: taskStatusMap['DONE'] || 0,
                cancelled: taskStatusMap['CANCELLED'] || 0,
            },
            messages: { total30d: totalMessages, perDay: messagesPerDay },
            conversations: totalConversations,
            support: {
                total: totalSupport,
                open: supportStatusMap['OPEN'] || 0,
                inProgress: supportStatusMap['IN_PROGRESS'] || 0,
                resolved: supportStatusMap['RESOLVED'] || 0,
            },
            recentTasks,
            departments: departmentStats.map((d: any) => ({
                name: d.name,
                memberCount: d._count.memberships,
            })),
        });
    } catch (error) {
        console.error('[Admin/Analytics] Error:', error);
        return apiError('Internal error', 500);
    }
}
