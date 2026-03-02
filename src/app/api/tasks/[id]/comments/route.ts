import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest, apiSuccess, apiError } from '@/lib/api-utils';

// GET /api/tasks/[id]/comments — list comments
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const authUser = await authenticateRequest(request);
    if (!authUser) return apiError('Unauthorized', 401);
    const { id } = await params;

    const comments = await prisma.taskComment.findMany({
        where: { taskId: id },
        orderBy: { createdAt: 'asc' },
        include: {
            task: false,
        },
    });

    // Get user names
    const userIds = [...new Set(comments.map(c => c.userId))];
    const users = await prisma.user.findMany({
        where: { id: { in: userIds } },
        select: { id: true, displayName: true },
    });
    const userMap = Object.fromEntries(users.map(u => [u.id, u.displayName]));

    return apiSuccess(comments.map(c => ({
        id: c.id,
        content: c.content,
        userId: c.userId,
        userName: userMap[c.userId] || 'Unknown',
        createdAt: c.createdAt,
    })));
}

// POST /api/tasks/[id]/comments — add comment
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const authUser = await authenticateRequest(request);
    if (!authUser) return apiError('Unauthorized', 401);
    const { id } = await params;
    const { content } = await request.json();
    if (!content?.trim()) return apiError('content required', 400);

    // Verify task exists
    const task = await prisma.task.findFirst({
        where: { id, workspaceId: authUser.workspaceId },
    });
    if (!task) return apiError('Task not found', 404);

    const comment = await prisma.taskComment.create({
        data: { taskId: id, userId: authUser.userId, content: content.trim() },
    });

    // Notify assignee if commenter is not the assignee
    if (task.assigneeId !== authUser.userId) {
        const { createNotification } = await import('@/lib/notifications');
        createNotification({
            workspaceId: authUser.workspaceId,
            userId: task.assigneeId,
            type: 'TASK_UPDATED',
            title: `Bình luận mới trong "${task.title}"`,
            body: content.trim().substring(0, 100),
            link: '/tasks',
            actorId: authUser.userId,
            entityId: task.id,
        });
    }

    return apiSuccess(comment, 201);
}
