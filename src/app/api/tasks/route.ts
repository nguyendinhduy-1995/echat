import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest, isRoleAtLeast } from '@/lib/rbac';
import { apiError, apiSuccess, apiUnauthorized } from '@/lib/api-response';
import { Role } from '@prisma/client';
import { createNotification } from '@/lib/notifications';

// GET /api/tasks — List tasks for current user (assignee or assigner)
export async function GET(req: NextRequest) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) return apiUnauthorized();

        const period = req.nextUrl.searchParams.get('period') || undefined;
        const status = req.nextUrl.searchParams.get('status') || undefined;
        const role = req.nextUrl.searchParams.get('role') || 'assignee'; // 'assignee' or 'assigner'
        const limit = parseInt(req.nextUrl.searchParams.get('limit') || '50');

        const where: any = { workspaceId: authUser.workspaceId };
        if (role === 'assigner') {
            where.assignerId = authUser.userId;
        } else {
            where.assigneeId = authUser.userId;
        }
        if (period) where.period = period;
        if (status) where.status = status;

        const tasks = await prisma.task.findMany({
            where,
            orderBy: [{ priority: 'desc' }, { deadline: 'asc' }],
            take: limit,
        });

        // Fetch user info for assignee/assigner
        const userIds = [...new Set(tasks.flatMap(t => [t.assigneeId, t.assignerId]))];
        const users = await prisma.user.findMany({
            where: { id: { in: userIds } },
            select: { id: true, displayName: true, email: true, avatarUrl: true },
        });
        const userMap = Object.fromEntries(users.map(u => [u.id, u]));

        // Stats
        const stats = {
            total: tasks.length,
            todo: tasks.filter(t => t.status === 'TODO').length,
            inProgress: tasks.filter(t => t.status === 'IN_PROGRESS').length,
            review: tasks.filter(t => t.status === 'REVIEW').length,
            done: tasks.filter(t => t.status === 'DONE').length,
            overdue: tasks.filter(t => t.deadline < new Date() && t.status !== 'DONE' && t.status !== 'CANCELLED').length,
        };

        return apiSuccess({
            tasks: tasks.map(t => ({
                ...t,
                assignee: userMap[t.assigneeId] || null,
                assigner: userMap[t.assignerId] || null,
            })),
            stats,
        });
    } catch (error) {
        console.error('[Tasks/List] Error:', error);
        return apiError('Internal server error', 500);
    }
}

// POST /api/tasks — Create a new task (managers/admins)
export async function POST(req: NextRequest) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) return apiUnauthorized();

        // Only managers and admins can create tasks
        if (!isRoleAtLeast(authUser.role as Role, Role.MANAGER)) {
            return apiError('Chỉ quản lý mới có thể giao việc', 403);
        }

        const body = await req.json();
        const { title, description, period, priority, assigneeId, departmentId, deadline } = body;

        if (!title?.trim() || !assigneeId || !deadline) {
            return apiError('title, assigneeId, and deadline are required', 400);
        }

        const task = await prisma.task.create({
            data: {
                workspaceId: authUser.workspaceId,
                startDate: new Date(),
                title: title.trim(),
                description: description?.trim() || null,
                period: period || 'DAILY',
                priority: priority || 'MEDIUM',
                assigneeId,
                assignerId: authUser.userId,
                departmentId: departmentId || null,
                deadline: new Date(deadline),
            },
        });

        // Notify assignee
        if (assigneeId !== authUser.userId) {
            createNotification({
                workspaceId: authUser.workspaceId,
                userId: assigneeId,
                type: 'TASK_ASSIGNED',
                title: `Bạn được giao việc mới: ${title.trim()}`,
                body: `Deadline: ${new Date(deadline).toLocaleDateString('vi-VN')}`,
                link: '/tasks',
                actorId: authUser.userId,
                entityId: task.id,
            });
        }

        return apiSuccess(task);
    } catch (error) {
        console.error('[Tasks/Create] Error:', error);
        return apiError('Internal server error', 500);
    }
}
