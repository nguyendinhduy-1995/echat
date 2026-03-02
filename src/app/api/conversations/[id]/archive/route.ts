import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest } from '@/lib/rbac';
import { apiError, apiSuccess, apiUnauthorized } from '@/lib/api-response';

// Toggle archive conversation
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
            data: { isArchived: !member.isArchived },
        });

        return apiSuccess({ isArchived: !member.isArchived });
    } catch (error) {
        console.error('[Conversation/Archive] Error:', error);
        return apiError('Internal server error', 500);
    }
}
