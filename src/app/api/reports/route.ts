import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest } from '@/lib/rbac';

export async function GET(req: NextRequest) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const { searchParams } = new URL(req.url);
        const range = searchParams.get('range') || 'week';

        // Get role from membership
        const membership = await prisma.membership.findUnique({
            where: { workspaceId_userId: { workspaceId: authUser.workspaceId, userId: authUser.userId } },
        });
        const isAdmin = membership?.role === 'ORG_ADMIN';

        const now = new Date();
        const startDate = new Date();
        if (range === 'month') startDate.setDate(now.getDate() - 30);
        else startDate.setDate(now.getDate() - 7);

        const whereBase: any = {
            workspaceId: authUser.workspaceId,
            createdAt: { gte: startDate },
        };

        // Task stats
        const taskWhere = isAdmin ? whereBase : { ...whereBase, OR: [{ assigneeId: authUser.userId }, { assignerId: authUser.userId }] };

        const [totalTasks, doneTasks, overdueTasks, inProgressTasks] = await Promise.all([
            (prisma as any).task.count({ where: taskWhere }),
            (prisma as any).task.count({ where: { ...taskWhere, status: 'DONE' } }),
            (prisma as any).task.count({ where: { ...taskWhere, status: { not: 'DONE' }, deadline: { lt: now } } }),
            (prisma as any).task.count({ where: { ...taskWhere, status: 'IN_PROGRESS' } }),
        ]);

        // Support stats
        const supportWhere = isAdmin ? whereBase : { ...whereBase, requesterId: authUser.userId };
        const [totalSupport, resolvedSupport] = await Promise.all([
            (prisma as any).supportRequest.count({ where: supportWhere }),
            (prisma as any).supportRequest.count({ where: { ...supportWhere, status: 'RESOLVED' } }),
        ]);

        // Per-day breakdown for chart
        const days: { date: string; done: number; created: number }[] = [];
        const dayCount = range === 'month' ? 30 : 7;
        for (let i = dayCount - 1; i >= 0; i--) {
            const dayStart = new Date(now);
            dayStart.setDate(now.getDate() - i);
            dayStart.setHours(0, 0, 0, 0);
            const dayEnd = new Date(dayStart);
            dayEnd.setDate(dayStart.getDate() + 1);

            const [done, created] = await Promise.all([
                (prisma as any).task.count({ where: { ...taskWhere, completedAt: { gte: dayStart, lt: dayEnd } } }),
                (prisma as any).task.count({ where: { ...taskWhere, createdAt: { gte: dayStart, lt: dayEnd } } }),
            ]);

            days.push({
                date: dayStart.toISOString().split('T')[0],
                done,
                created,
            });
        }

        // Top performers (admin only)
        let topPerformers: any[] = [];
        if (isAdmin) {
            const doneTasksByUser = await (prisma as any).task.groupBy({
                by: ['assigneeId'],
                where: { ...whereBase, status: 'DONE' },
                _count: true,
                orderBy: { _count: { assigneeId: 'desc' } },
                take: 5,
            });

            const userIds = doneTasksByUser.map((t: any) => t.assigneeId);
            const users = await prisma.user.findMany({
                where: { id: { in: userIds } },
                select: { id: true, displayName: true },
            });
            const userMap = Object.fromEntries(users.map(u => [u.id, u.displayName]));

            topPerformers = doneTasksByUser.map((t: any) => ({
                name: userMap[t.assigneeId] || 'N/A',
                count: t._count,
            }));
        }

        return NextResponse.json({
            range,
            tasks: { total: totalTasks, done: doneTasks, overdue: overdueTasks, inProgress: inProgressTasks },
            support: { total: totalSupport, resolved: resolvedSupport },
            dailyStats: days,
            topPerformers,
            completionRate: totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0,
        });
    } catch (error) {
        console.error('Reports error:', error);
        return NextResponse.json({ error: 'Failed to generate report' }, { status: 500 });
    }
}
