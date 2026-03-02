import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest } from '@/lib/rbac';
import { apiError, apiSuccess, apiUnauthorized } from '@/lib/api-response';

// GET /api/conversations/:id/export — Export chat history as JSON
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) return apiUnauthorized();

        const { id: conversationId } = await params;

        // Verify membership
        const member = await prisma.conversationMember.findUnique({
            where: { conversationId_userId: { conversationId, userId: authUser.userId } },
        });
        if (!member) return apiError('Not a member', 403);

        const conversation = await prisma.conversation.findUnique({
            where: { id: conversationId },
            select: { title: true, type: true },
        });

        const messages = await prisma.message.findMany({
            where: { conversationId, deletedAt: null },
            include: {
                sender: { select: { displayName: true, email: true } },
            },
            orderBy: { createdAt: 'asc' },
            take: 5000, // Limit to prevent abuse
        });

        const exportData = messages.map(m => ({
            time: m.createdAt.toISOString(),
            sender: m.sender?.displayName || 'Hệ thống',
            type: m.type,
            content: m.content,
        }));

        // Build text export
        const textLines = [
            `=== Lịch sử chat: ${conversation?.title || 'Cuộc trò chuyện'} ===`,
            `Xuất lúc: ${new Date().toLocaleString('vi-VN')}`,
            `Tổng tin nhắn: ${messages.length}`,
            '---',
            ...exportData.map(m => `[${new Date(m.time).toLocaleString('vi-VN')}] ${m.sender}: ${m.content}`),
        ];

        return new Response(textLines.join('\n'), {
            headers: {
                'Content-Type': 'text/plain; charset=utf-8',
                'Content-Disposition': `attachment; filename="chat-export-${conversationId.substring(0, 8)}.txt"`,
            },
        });
    } catch (error) {
        console.error('[Conversation/Export] Error:', error);
        return apiError('Internal server error', 500);
    }
}
