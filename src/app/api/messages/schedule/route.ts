import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest } from '@/lib/rbac';
import { apiError, apiSuccess, apiUnauthorized } from '@/lib/api-response';

// POST /api/messages/schedule — Schedule a message for later
export async function POST(req: NextRequest) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) return apiUnauthorized();

        const { conversationId, content, scheduledAt } = await req.json();

        if (!conversationId || !content?.trim() || !scheduledAt) {
            return apiError('conversationId, content, and scheduledAt are required', 400);
        }

        const scheduleDate = new Date(scheduledAt);
        if (scheduleDate <= new Date()) {
            return apiError('Thời gian lên lịch phải ở tương lai', 400);
        }

        // Verify membership
        const member = await prisma.conversationMember.findUnique({
            where: { conversationId_userId: { conversationId, userId: authUser.userId } },
        });
        if (!member || member.leftAt) return apiError('Not a member', 403);

        // Create the scheduled message
        const msg = await prisma.message.create({
            data: {
                conversationId,
                senderId: authUser.userId,
                type: 'TEXT',
                content: content.trim(),
                metadata: {
                    scheduled: true,
                    scheduledAt: scheduleDate.toISOString(),
                    status: 'PENDING',
                },
            },
        });

        return apiSuccess({ id: msg.id, scheduledAt: scheduleDate.toISOString(), message: 'Đã lên lịch gửi' });
    } catch (error) {
        console.error('[Message/Schedule] Error:', error);
        return apiError('Internal server error', 500);
    }
}

// GET /api/messages/schedule — List scheduled messages for user
export async function GET(req: NextRequest) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) return apiUnauthorized();

        const scheduled = await prisma.message.findMany({
            where: {
                senderId: authUser.userId,
                metadata: { path: ['scheduled'], equals: true },
            },
            include: {
                conversation: { select: { title: true, type: true } },
            },
            orderBy: { createdAt: 'asc' },
            take: 50,
        });

        return apiSuccess(scheduled.map(m => ({
            id: m.id,
            conversationId: m.conversationId,
            conversationTitle: m.conversation.title,
            content: m.content,
            scheduledAt: (m.metadata as any)?.scheduledAt,
            status: (m.metadata as any)?.status,
        })));
    } catch (error) {
        console.error('[Message/Schedule/List] Error:', error);
        return apiError('Internal server error', 500);
    }
}
