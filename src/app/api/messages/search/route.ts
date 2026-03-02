import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest } from '@/lib/rbac';
import { apiError, apiSuccess, apiUnauthorized } from '@/lib/api-response';

// GET /api/messages/search?q=keyword — Search messages across all conversations
export async function GET(req: NextRequest) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) return apiUnauthorized();

        const q = req.nextUrl.searchParams.get('q')?.trim();
        if (!q || q.length < 2) {
            return apiError('Query must be at least 2 characters', 400);
        }

        // Get user's conversation IDs
        const memberships = await prisma.conversationMember.findMany({
            where: { userId: authUser.userId, leftAt: null },
            select: { conversationId: true },
        });
        const convIds = memberships.map(m => m.conversationId);

        if (convIds.length === 0) return apiSuccess([]);

        // Search messages
        const messages = await prisma.message.findMany({
            where: {
                conversationId: { in: convIds },
                content: { contains: q, mode: 'insensitive' },
                deletedAt: null,
                type: 'TEXT',
            },
            include: {
                sender: { select: { id: true, displayName: true } },
                conversation: { select: { id: true, title: true, type: true } },
            },
            orderBy: { createdAt: 'desc' },
            take: 30,
        });

        return apiSuccess(messages.map(m => ({
            id: m.id,
            content: m.content,
            sender: m.sender,
            conversation: m.conversation,
            createdAt: m.createdAt,
        })));
    } catch (error) {
        console.error('[Messages/Search] Error:', error);
        return apiError('Internal server error', 500);
    }
}
