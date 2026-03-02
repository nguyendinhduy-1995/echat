import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest } from '@/lib/rbac';
import { apiError, apiSuccess, apiUnauthorized } from '@/lib/api-response';

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) return apiUnauthorized();

        const { id: conversationId } = await params;

        // Verify membership
        const member = await prisma.conversationMember.findUnique({
            where: { conversationId_userId: { conversationId, userId: authUser.userId } },
        });

        if (!member) return apiError('Not a member', 403);

        // Cannot leave if you're the only OWNER
        if (member.role === 'OWNER') {
            const otherAdmins = await prisma.conversationMember.count({
                where: {
                    conversationId,
                    role: { in: ['OWNER', 'ADMIN'] },
                    userId: { not: authUser.userId },
                },
            });
            if (otherAdmins === 0) {
                return apiError('Bạn cần chuyển quyền admin trước khi rời nhóm', 400);
            }
        }

        // Remove member
        await prisma.conversationMember.delete({ where: { id: member.id } });

        // Add system message
        const user = await prisma.user.findUnique({ where: { id: authUser.userId }, select: { displayName: true } });
        await prisma.message.create({
            data: {
                conversationId,
                type: 'SYSTEM',
                content: `${user?.displayName || 'Thành viên'} đã rời nhóm`,
            },
        });

        return apiSuccess({ message: 'Đã rời nhóm' });
    } catch (error) {
        console.error('[Conversation/Leave] Error:', error);
        return apiError('Internal server error', 500);
    }
}
