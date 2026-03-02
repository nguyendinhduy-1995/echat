import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest } from '@/lib/rbac';
import { apiError, apiSuccess, apiUnauthorized } from '@/lib/api-response';

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) return apiUnauthorized();

        const { id: conversationId } = await params;

        const member = await prisma.conversationMember.findUnique({
            where: { conversationId_userId: { conversationId, userId: authUser.userId } },
        });

        if (!member) return apiError('Not a member', 403);

        await prisma.conversationMember.update({
            where: { id: member.id },
            data: { isMuted: !member.isMuted },
        });

        return apiSuccess({ isMuted: !member.isMuted });
    } catch (error) {
        console.error('[Conversation/Mute] Error:', error);
        return apiError('Internal server error', 500);
    }
}
