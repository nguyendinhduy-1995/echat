import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest } from '@/lib/rbac';
import { apiError, apiSuccess, apiUnauthorized, apiForbidden } from '@/lib/api-response';

// POST /api/messages/:id/receipts — Mark message as delivered/seen
export async function POST(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const user = await authenticateRequest(req);
    if (!user) return apiUnauthorized();

    const { id: messageId } = await params;

    const message = await prisma.message.findUnique({
        where: { id: messageId },
        select: { conversationId: true, senderId: true },
    });

    if (!message) return apiError('Message not found', 404);

    // Don't create receipt for own messages
    if (message.senderId === user.userId) {
        return apiSuccess({ message: 'Own message — no receipt needed' });
    }

    // Verify membership
    const membership = await prisma.conversationMember.findUnique({
        where: {
            conversationId_userId: {
                conversationId: message.conversationId,
                userId: user.userId,
            },
        },
    });
    if (!membership || membership.leftAt) return apiForbidden('Not a member');

    const body = await req.json();
    const { status } = body; // 'delivered' | 'seen'

    const now = new Date();

    await prisma.messageReceipt.upsert({
        where: { messageId_userId: { messageId, userId: user.userId } },
        create: {
            messageId,
            userId: user.userId,
            deliveredAt: now,
            seenAt: status === 'seen' ? now : null,
        },
        update: {
            deliveredAt: now,
            ...(status === 'seen' ? { seenAt: now } : {}),
        },
    });

    return apiSuccess({ messageId, status });
}
