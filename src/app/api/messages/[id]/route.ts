import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest } from '@/lib/rbac';
import { apiError, apiSuccess, apiUnauthorized, apiForbidden, apiNotFound } from '@/lib/api-response';

// PATCH /api/messages/:id — Edit or pin/star message
export async function PATCH(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const user = await authenticateRequest(req);
    if (!user) return apiUnauthorized();

    const { id: messageId } = await params;

    const message = await prisma.message.findUnique({
        where: { id: messageId },
    });
    if (!message || message.deletedAt) return apiNotFound('Message not found');

    // Verify membership
    const membership = await prisma.conversationMember.findUnique({
        where: { conversationId_userId: { conversationId: message.conversationId, userId: user.userId } },
    });
    if (!membership || membership.leftAt) return apiForbidden('Not a member');

    const body = await req.json();
    const { content, isPinned, isStarred } = body;

    // Only sender can edit content
    if (content !== undefined && message.senderId !== user.userId) {
        return apiForbidden('Only the sender can edit this message');
    }

    // Only admin can pin
    if (isPinned !== undefined && membership.role === 'MEMBER') {
        return apiForbidden('Only admins can pin messages');
    }

    const updated = await prisma.message.update({
        where: { id: messageId },
        data: {
            ...(content !== undefined ? { content, editedAt: new Date() } : {}),
            ...(isPinned !== undefined ? { isPinned } : {}),
            ...(isStarred !== undefined ? { isStarred } : {}),
        },
    });

    return apiSuccess({
        id: updated.id,
        content: updated.content,
        isPinned: updated.isPinned,
        isStarred: updated.isStarred,
        editedAt: updated.editedAt,
    });
}

// DELETE /api/messages/:id — Soft delete message
export async function DELETE(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const user = await authenticateRequest(req);
    if (!user) return apiUnauthorized();

    const { id: messageId } = await params;

    const message = await prisma.message.findUnique({
        where: { id: messageId },
    });
    if (!message || message.deletedAt) return apiNotFound('Message not found');

    // Only sender or admin can delete
    const membership = await prisma.conversationMember.findUnique({
        where: { conversationId_userId: { conversationId: message.conversationId, userId: user.userId } },
    });
    if (!membership || membership.leftAt) return apiForbidden();

    if (message.senderId !== user.userId && membership.role === 'MEMBER') {
        return apiForbidden('Only the sender or admins can delete this message');
    }

    await prisma.message.update({
        where: { id: messageId },
        data: { deletedAt: new Date() },
    });

    return apiSuccess({ message: 'Message deleted' });
}
