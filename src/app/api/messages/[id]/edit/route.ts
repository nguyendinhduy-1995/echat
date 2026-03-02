import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest } from '@/lib/rbac';
import { apiError, apiSuccess, apiUnauthorized } from '@/lib/api-response';

// Edit a message (only sender, within 15 minutes)
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) return apiUnauthorized();

        const { id: messageId } = await params;
        const body = await req.json();
        const { content } = body;

        if (!content || content.trim().length === 0) {
            return apiError('Nội dung không được để trống', 400);
        }

        const message = await prisma.message.findUnique({ where: { id: messageId } });
        if (!message) return apiError('Tin nhắn không tồn tại', 404);
        if (message.senderId !== authUser.userId) return apiError('Chỉ có thể sửa tin nhắn của bạn', 403);

        // Check time limit (15 minutes)
        const minutesAgo = (Date.now() - new Date(message.createdAt).getTime()) / 60000;
        if (minutesAgo > 15) {
            return apiError('Chỉ có thể sửa tin nhắn trong vòng 15 phút', 400);
        }

        const updated = await prisma.message.update({
            where: { id: messageId },
            data: { content: content.trim(), editedAt: new Date() },
            select: { id: true, content: true, editedAt: true },
        });

        return apiSuccess(updated);
    } catch (error) {
        console.error('[Message/Edit] Error:', error);
        return apiError('Internal server error', 500);
    }
}
