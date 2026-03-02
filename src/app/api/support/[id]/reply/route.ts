import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest } from '@/lib/rbac';
import { apiError, apiSuccess, apiUnauthorized } from '@/lib/api-response';

// POST /api/support/:id/reply — Add reply
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) return apiUnauthorized();
        const { id } = await params;

        const request = await prisma.supportRequest.findUnique({ where: { id } });
        if (!request || request.workspaceId !== authUser.workspaceId) return apiError('Not found', 404);

        const { content } = await req.json();
        if (!content?.trim()) return apiError('Content is required', 400);

        const reply = await prisma.supportReply.create({
            data: { supportRequestId: id, userId: authUser.userId, content: content.trim() },
        });

        return apiSuccess(reply);
    } catch (error) {
        return apiError('Internal server error', 500);
    }
}
