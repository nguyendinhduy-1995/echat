import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest, isRoleAtLeast } from '@/lib/rbac';
import { apiError, apiSuccess, apiUnauthorized } from '@/lib/api-response';
import { Role } from '@prisma/client';

// GET /api/tasks/:id — Get task detail
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) return apiUnauthorized();
        const { id } = await params;

        const task = await prisma.task.findUnique({
            where: { id },
            include: {
                comments: { orderBy: { createdAt: 'asc' } },
            },
        });
        if (!task || task.workspaceId !== authUser.workspaceId) return apiError('Not found', 404);

        const userIds = [task.assigneeId, task.assignerId, ...task.comments.map(c => c.userId)];
        const users = await prisma.user.findMany({
            where: { id: { in: [...new Set(userIds)] } },
            select: { id: true, displayName: true, email: true, avatarUrl: true },
        });
        const userMap = Object.fromEntries(users.map(u => [u.id, u]));

        return apiSuccess({
            ...task,
            assignee: userMap[task.assigneeId],
            assigner: userMap[task.assignerId],
            comments: task.comments.map(c => ({ ...c, user: userMap[c.userId] })),
        });
    } catch (error) {
        return apiError('Internal server error', 500);
    }
}

// PATCH /api/tasks/:id — Update task (status, report, feedback)
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) return apiUnauthorized();
        const { id } = await params;

        const task = await prisma.task.findUnique({ where: { id } });
        if (!task || task.workspaceId !== authUser.workspaceId) return apiError('Not found', 404);

        const body = await req.json();
        const data: any = {};

        // Status update
        if (body.status) data.status = body.status;
        if (body.status === 'DONE') data.completedAt = new Date();

        // Task details (only assigner can edit)
        if (task.assignerId === authUser.userId) {
            if (body.title) data.title = body.title;
            if (body.description !== undefined) data.description = body.description;
            if (body.priority) data.priority = body.priority;
            if (body.deadline) data.deadline = new Date(body.deadline);
            if (body.reportRating) data.reportRating = body.reportRating;
            if (body.reportFeedback !== undefined) data.reportFeedback = body.reportFeedback;
        }

        // Report (only assignee can submit)
        if (task.assigneeId === authUser.userId) {
            if (body.reportContent !== undefined) data.reportContent = body.reportContent;
            if (body.reportAttachments !== undefined) data.reportAttachments = body.reportAttachments;
        }

        const updated = await prisma.task.update({ where: { id }, data });
        return apiSuccess(updated);
    } catch (error) {
        return apiError('Internal server error', 500);
    }
}

// DELETE /api/tasks/:id — Delete task (only assigner)
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) return apiUnauthorized();
        const { id } = await params;

        const task = await prisma.task.findUnique({ where: { id } });
        if (!task || task.workspaceId !== authUser.workspaceId) return apiError('Not found', 404);
        if (task.assignerId !== authUser.userId) return apiError('Only assigner can delete', 403);

        await prisma.task.delete({ where: { id } });
        return apiSuccess({ deleted: true });
    } catch (error) {
        return apiError('Internal server error', 500);
    }
}
