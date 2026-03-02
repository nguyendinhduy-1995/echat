import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest } from '@/lib/rbac';
import { apiError, apiSuccess, apiUnauthorized } from '@/lib/api-response';

// GET /api/messages/:id/replies — Get thread replies for a message
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) return apiUnauthorized();

        const { id: messageId } = await params;

        const replies = await prisma.message.findMany({
            where: { replyToId: messageId, deletedAt: null },
            include: {
                sender: { select: { id: true, displayName: true, avatarUrl: true } },
            },
            orderBy: { createdAt: 'asc' },
            take: 100,
        });

        return apiSuccess({
            count: replies.length,
            replies: replies.map(r => ({
                id: r.id,
                content: r.content,
                sender: r.sender,
                createdAt: r.createdAt,
            })),
        });
    } catch (error) {
        console.error('[Message/Replies] Error:', error);
        return apiError('Internal server error', 500);
    }
}
