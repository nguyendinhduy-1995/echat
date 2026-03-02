import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest } from '@/lib/rbac';
import { apiError, apiSuccess, apiUnauthorized, parsePagination, paginatedResponse } from '@/lib/api-response';

// GET /api/search/messages?q=...&conversationId=...
export async function GET(req: NextRequest) {
    const user = await authenticateRequest(req);
    if (!user) return apiUnauthorized();

    const { searchParams } = new URL(req.url);
    const query = searchParams.get('q');
    const conversationId = searchParams.get('conversationId');
    const pagination = parsePagination(searchParams);

    if (!query || query.trim().length < 2) {
        return apiError('Search query must be at least 2 characters', 400);
    }

    // Get user's conversations
    const userConversations = await prisma.conversationMember.findMany({
        where: { userId: user.userId, leftAt: null },
        select: { conversationId: true },
    });
    const conversationIds = conversationId
        ? [conversationId]
        : userConversations.map(c => c.conversationId);

    const where: any = {
        conversationId: { in: conversationIds },
        content: { contains: query, mode: 'insensitive' },
        deletedAt: null,
    };

    const [messages, total] = await Promise.all([
        prisma.message.findMany({
            where,
            include: {
                sender: { select: { id: true, displayName: true, avatarUrl: true } },
                conversation: { select: { id: true, type: true, title: true } },
            },
            orderBy: { createdAt: 'desc' },
            skip: pagination.skip,
            take: pagination.limit,
        }),
        prisma.message.count({ where }),
    ]);

    const results = messages.map(m => ({
        id: m.id,
        content: m.content,
        type: m.type,
        createdAt: m.createdAt,
        sender: m.sender,
        conversation: m.conversation,
    }));

    return apiSuccess(paginatedResponse(results, total, pagination));
}
