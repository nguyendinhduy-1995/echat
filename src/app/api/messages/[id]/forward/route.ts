import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest } from '@/lib/rbac';
import { apiError, apiSuccess, apiUnauthorized } from '@/lib/api-response';

// Forward a message to another conversation
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) return apiUnauthorized();

        const { id: messageId } = await params;
        const body = await req.json();
        const { targetConversationId } = body;

        if (!targetConversationId) {
            return apiError('Target conversation required', 400);
        }

        // Check source message exists
        const sourceMsg = await prisma.message.findUnique({
            where: { id: messageId },
            include: { sender: { select: { displayName: true } } },
        });
        if (!sourceMsg) return apiError('Message not found', 404);

        // Check target membership
        const targetMember = await prisma.conversationMember.findUnique({
            where: { conversationId_userId: { conversationId: targetConversationId, userId: authUser.userId } },
        });
        if (!targetMember || targetMember.leftAt) return apiError('Not a member of target conversation', 403);

        // Create forwarded message
        const forwarded = await prisma.message.create({
            data: {
                conversationId: targetConversationId,
                senderId: authUser.userId,
                type: 'TEXT',
                content: sourceMsg.content,
                metadata: {
                    forwarded: true,
                    originalSender: sourceMsg.sender?.displayName || 'Không rõ',
                    originalMessageId: sourceMsg.id,
                },
            },
        });

        // Update target conversation timestamp
        await prisma.conversation.update({
            where: { id: targetConversationId },
            data: { updatedAt: new Date() },
        });

        return apiSuccess({ id: forwarded.id, message: 'Đã chuyển tiếp' });
    } catch (error) {
        console.error('[Message/Forward] Error:', error);
        return apiError('Internal server error', 500);
    }
}
