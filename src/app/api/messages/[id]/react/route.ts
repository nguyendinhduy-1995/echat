import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest } from '@/lib/rbac';
import { apiError, apiSuccess, apiUnauthorized } from '@/lib/api-response';

// Toggle emoji reaction on a message
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) return apiUnauthorized();

        const { id: messageId } = await params;
        const body = await req.json();
        const { emoji } = body;

        if (!emoji || typeof emoji !== 'string') {
            return apiError('Emoji is required', 400);
        }

        // Check if reaction already exists → toggle
        const existing = await prisma.messageReaction.findUnique({
            where: { messageId_userId_emoji: { messageId, userId: authUser.userId, emoji } },
        });

        if (existing) {
            await prisma.messageReaction.delete({ where: { id: existing.id } });
            return apiSuccess({ action: 'removed', emoji });
        } else {
            await prisma.messageReaction.create({
                data: { messageId, userId: authUser.userId, emoji },
            });
            return apiSuccess({ action: 'added', emoji });
        }
    } catch (error) {
        console.error('[Message/React] Error:', error);
        return apiError('Internal server error', 500);
    }
}
