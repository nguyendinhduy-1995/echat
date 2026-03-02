import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest } from '@/lib/rbac';
import { apiError, apiSuccess, apiUnauthorized } from '@/lib/api-response';

// POST /api/messages/:id/bookmark — Toggle bookmark on a message
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) return apiUnauthorized();

        const { id: messageId } = await params;

        const msg = await prisma.message.findUnique({ where: { id: messageId } });
        if (!msg) return apiError('Message not found', 404);

        // Check if user already has this bookmarked (using metadata)
        const existing = await prisma.message.findFirst({
            where: {
                id: messageId,
                metadata: { path: ['bookmarkedBy'], array_contains: authUser.userId },
            },
        });

        if (existing) {
            // Remove bookmark
            const bookmarkedBy = ((msg.metadata as any)?.bookmarkedBy || []).filter((id: string) => id !== authUser.userId);
            await prisma.message.update({
                where: { id: messageId },
                data: { metadata: { ...(msg.metadata as any || {}), bookmarkedBy } },
            });
            return apiSuccess({ bookmarked: false });
        } else {
            // Add bookmark
            const bookmarkedBy = [...((msg.metadata as any)?.bookmarkedBy || []), authUser.userId];
            await prisma.message.update({
                where: { id: messageId },
                data: { metadata: { ...(msg.metadata as any || {}), bookmarkedBy } },
            });
            return apiSuccess({ bookmarked: true });
        }
    } catch (error) {
        console.error('[Message/Bookmark] Error:', error);
        return apiError('Internal server error', 500);
    }
}
