import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest } from '@/lib/rbac';
import { apiError, apiSuccess, apiUnauthorized } from '@/lib/api-response';

// Toggle pin conversation in inbox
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
            data: { isPinned: !member.isPinned },
        });

        return apiSuccess({ isPinned: !member.isPinned });
    } catch (error) {
        console.error('[Conversation/Pin] Error:', error);
        return apiError('Internal server error', 500);
    }
}
