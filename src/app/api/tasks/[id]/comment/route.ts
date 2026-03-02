import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest } from '@/lib/rbac';
import { apiError, apiSuccess, apiUnauthorized } from '@/lib/api-response';

// POST /api/tasks/:id/comment — Add comment to task
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) return apiUnauthorized();
        const { id } = await params;

        const task = await prisma.task.findUnique({ where: { id } });
        if (!task || task.workspaceId !== authUser.workspaceId) return apiError('Not found', 404);

        const { content } = await req.json();
        if (!content?.trim()) return apiError('Content is required', 400);

        const comment = await prisma.taskComment.create({
            data: { taskId: id, userId: authUser.userId, content: content.trim() },
        });

        return apiSuccess(comment);
    } catch (error) {
        return apiError('Internal server error', 500);
    }
}
