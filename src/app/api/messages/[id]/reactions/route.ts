import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest, apiSuccess, apiError } from '@/lib/api-utils';

// GET /api/messages/[id]/reactions — list reactions
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const authUser = await authenticateRequest(request);
    if (!authUser) return apiError('Unauthorized', 401);
    const { id } = await params;

    const reactions = await prisma.messageReaction.findMany({
        where: { messageId: id },
        select: {
            id: true,
            emoji: true,
            userId: true,
            user: { select: { displayName: true } },
        },
    });

    // Group by emoji
    const grouped: Record<string, { emoji: string; count: number; users: { id: string; name: string }[]; reacted: boolean }> = {};
    reactions.forEach(r => {
        if (!grouped[r.emoji]) grouped[r.emoji] = { emoji: r.emoji, count: 0, users: [], reacted: false };
        grouped[r.emoji].count++;
        grouped[r.emoji].users.push({ id: r.userId, name: r.user.displayName });
        if (r.userId === authUser.userId) grouped[r.emoji].reacted = true;
    });

    return apiSuccess(Object.values(grouped));
}

// POST /api/messages/[id]/reactions — toggle reaction
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const authUser = await authenticateRequest(request);
    if (!authUser) return apiError('Unauthorized', 401);
    const { id } = await params;
    const { emoji } = await request.json();
    if (!emoji) return apiError('emoji required', 400);

    // Check if already reacted
    const existing = await prisma.messageReaction.findUnique({
        where: { messageId_userId_emoji: { messageId: id, userId: authUser.userId, emoji } },
    });

    if (existing) {
        await prisma.messageReaction.delete({ where: { id: existing.id } });
        return apiSuccess({ action: 'removed', emoji });
    } else {
        await prisma.messageReaction.create({
            data: { messageId: id, userId: authUser.userId, emoji },
        });
        return apiSuccess({ action: 'added', emoji });
    }
}
