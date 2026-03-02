import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest } from '@/lib/rbac';
import { apiError, apiSuccess, apiCreated, apiUnauthorized, apiForbidden } from '@/lib/api-response';
import { v4 as uuidv4 } from 'uuid';

// GET /api/conversations/:id/messages — Load messages (cursor pagination)
export async function GET(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const user = await authenticateRequest(req);
    if (!user) return apiUnauthorized();

    const { id: conversationId } = await params;

    // Verify membership
    const membership = await prisma.conversationMember.findUnique({
        where: { conversationId_userId: { conversationId, userId: user.userId } },
    });
    if (!membership || membership.leftAt) return apiForbidden('Not a member');

    const { searchParams } = new URL(req.url);
    const before = searchParams.get('before'); // cursor: message ID
    const limit = Math.min(50, Math.max(1, parseInt(searchParams.get('limit') || '30', 10)));

    let cursor: any = undefined;
    if (before) {
        const cursorMsg = await prisma.message.findUnique({ where: { id: before } });
        if (cursorMsg) {
            cursor = { createdAt: { lt: cursorMsg.createdAt } };
        }
    }

    const messages = await prisma.message.findMany({
        where: {
            conversationId,
            deletedAt: null,
            ...(cursor || {}),
        },
        include: {
            sender: {
                select: { id: true, displayName: true, avatarUrl: true },
            },
            replyTo: {
                select: {
                    id: true,
                    content: true,
                    type: true,
                    sender: { select: { id: true, displayName: true } },
                },
            },
            receipts: {
                select: { userId: true, deliveredAt: true, seenAt: true },
            },
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
    });

    // Mark messages as delivered for this user
    const undeliveredIds = messages
        .filter(m => m.senderId !== user.userId)
        .map(m => m.id);

    if (undeliveredIds.length > 0) {
        // Upsert receipts
        for (const msgId of undeliveredIds) {
            await prisma.messageReceipt.upsert({
                where: { messageId_userId: { messageId: msgId, userId: user.userId } },
                create: { messageId: msgId, userId: user.userId, deliveredAt: new Date() },
                update: { deliveredAt: new Date() },
            });
        }
    }

    const result = messages.reverse().map(m => ({
        id: m.id,
        clientMsgId: m.clientMsgId,
        type: m.type,
        content: m.content,
        metadata: m.metadata,
        isPinned: m.isPinned,
        isStarred: m.isStarred,
        editedAt: m.editedAt,
        createdAt: m.createdAt,
        sender: m.sender ? {
            id: m.sender.id,
            displayName: m.sender.displayName,
            avatarUrl: m.sender.avatarUrl,
        } : null,
        replyTo: m.replyTo ? {
            id: m.replyTo.id,
            content: m.replyTo.content,
            type: m.replyTo.type,
            senderName: m.replyTo.sender?.displayName,
        } : null,
        receipts: m.receipts.map(r => ({
            userId: r.userId,
            delivered: !!r.deliveredAt,
            seen: !!r.seenAt,
        })),
        isMine: m.senderId === user.userId,
    }));

    return apiSuccess({
        messages: result,
        hasMore: messages.length === limit,
        oldestId: messages.length > 0 ? messages[0].id : null,
    });
}

// POST /api/conversations/:id/messages — Send a message
export async function POST(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const user = await authenticateRequest(req);
    if (!user) return apiUnauthorized();

    const { id: conversationId } = await params;

    // Verify membership
    const membership = await prisma.conversationMember.findUnique({
        where: { conversationId_userId: { conversationId, userId: user.userId } },
    });
    if (!membership || membership.leftAt) return apiForbidden('Not a member');

    // Check announcement mode
    const conv = await prisma.conversation.findUnique({ where: { id: conversationId } });
    if (conv?.isAnnouncement && membership.role === 'MEMBER') {
        return apiForbidden('Only admins can send messages in announcement mode');
    }

    try {
        const body = await req.json();
        const { clientMsgId, type, content, metadata, replyToId } = body;

        if (!content && type !== 'FILE') {
            return apiError('Message content is required', 400);
        }

        const message = await prisma.message.create({
            data: {
                clientMsgId: clientMsgId || uuidv4(),
                conversationId,
                senderId: user.userId,
                type: type || 'TEXT',
                content: content || '',
                metadata: metadata ? (metadata as any) : undefined,
                replyToId: replyToId || null,
            },
            include: {
                sender: {
                    select: { id: true, displayName: true, avatarUrl: true },
                },
                replyTo: {
                    select: {
                        id: true,
                        content: true,
                        type: true,
                        sender: { select: { displayName: true } },
                    },
                },
            },
        });

        // Update conversation's updatedAt
        await prisma.conversation.update({
            where: { id: conversationId },
            data: { updatedAt: new Date() },
        });

        return apiCreated({
            id: message.id,
            clientMsgId: message.clientMsgId,
            type: message.type,
            content: message.content,
            metadata: message.metadata,
            createdAt: message.createdAt,
            sender: message.sender,
            replyTo: message.replyTo,
            isMine: true,
        });
    } catch (error) {
        console.error('[Messages] Create error:', error);
        return apiError('Internal server error', 500);
    }
}
