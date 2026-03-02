import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest } from '@/lib/rbac';
import { apiError, apiSuccess, apiUnauthorized } from '@/lib/api-response';

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string; userId: string }> }) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) return apiUnauthorized();

        const { id: conversationId, userId: targetUserId } = await params;

        // Cannot remove yourself (use /leave instead)
        if (targetUserId === authUser.userId) {
            return apiError('Dùng chức năng rời nhóm thay vì xóa bản thân', 400);
        }

        // Verify requester is OWNER or ADMIN
        const requester = await prisma.conversationMember.findUnique({
            where: { conversationId_userId: { conversationId, userId: authUser.userId } },
        });

        if (!requester || !['OWNER', 'ADMIN'].includes(requester.role)) {
            return apiError('Chỉ quản trị viên mới có thể xóa thành viên', 403);
        }

        // Cannot remove OWNER
        const target = await prisma.conversationMember.findUnique({
            where: { conversationId_userId: { conversationId, userId: targetUserId } },
        });

        if (!target) return apiError('Thành viên không tồn tại', 404);
        if (target.role === 'OWNER') return apiError('Không thể xóa chủ nhóm', 403);

        // Remove
        await prisma.conversationMember.delete({ where: { id: target.id } });

        // System message
        const [actor, removed] = await Promise.all([
            prisma.user.findUnique({ where: { id: authUser.userId }, select: { displayName: true } }),
            prisma.user.findUnique({ where: { id: targetUserId }, select: { displayName: true } }),
        ]);

        await prisma.message.create({
            data: {
                conversationId,
                type: 'SYSTEM',
                content: `${actor?.displayName} đã xóa ${removed?.displayName} khỏi nhóm`,
            },
        });

        return apiSuccess({ message: 'Đã xóa thành viên' });
    } catch (error) {
        console.error('[Conversation/RemoveMember] Error:', error);
        return apiError('Internal server error', 500);
    }
}
