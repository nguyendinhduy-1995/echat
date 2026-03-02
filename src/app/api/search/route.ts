import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest } from '@/lib/rbac';
import { apiError, apiSuccess, apiUnauthorized } from '@/lib/api-response';

// GET /api/search?q=... — Global search across messages, tasks, support, announcements, docs
export async function GET(req: NextRequest) {
    const user = await authenticateRequest(req);
    if (!user) return apiUnauthorized();

    const { searchParams } = new URL(req.url);
    const query = searchParams.get('q')?.trim();
    if (!query || query.length < 2) return apiError('Từ khóa phải ít nhất 2 ký tự', 400);

    const wId = user.workspaceId;

    try {
        // Search in parallel
        const [tasks, support, announcements, messages] = await Promise.all([
            // Tasks
            prisma.task.findMany({
                where: { assigneeId: user.userId, title: { contains: query, mode: 'insensitive' } },
                take: 5,
                select: { id: true, title: true, status: true, deadline: true },
                orderBy: { createdAt: 'desc' },
            }).catch(() => []),

            // Support
            prisma.supportRequest.findMany({
                where: { workspaceId: wId, title: { contains: query, mode: 'insensitive' } },
                take: 5,
                select: { id: true, title: true, status: true, createdAt: true },
                orderBy: { createdAt: 'desc' },
            }).catch(() => []),

            // Announcements
            prisma.announcement.findMany({
                where: { workspaceId: wId, title: { contains: query, mode: 'insensitive' } },
                take: 5,
                select: { id: true, title: true, priority: true, publishedAt: true },
                orderBy: { createdAt: 'desc' },
            }).catch(() => []),

            // Messages
            (async () => {
                const memberships = await prisma.conversationMember.findMany({
                    where: { userId: user.userId, leftAt: null },
                    select: { conversationId: true },
                });
                return prisma.message.findMany({
                    where: {
                        conversationId: { in: memberships.map(m => m.conversationId) },
                        content: { contains: query, mode: 'insensitive' },
                        deletedAt: null,
                    },
                    take: 5,
                    select: {
                        id: true, content: true, createdAt: true,
                        conversation: { select: { id: true, title: true, type: true } },
                        sender: { select: { displayName: true } },
                    },
                    orderBy: { createdAt: 'desc' },
                });
            })().catch(() => []),
        ]);

        return apiSuccess({
            tasks: (tasks as any[]).map(t => ({ ...t, _type: 'task', _link: '/tasks' })),
            support: (support as any[]).map(s => ({ ...s, _type: 'support', _link: '/support' })),
            announcements: (announcements as any[]).map(a => ({ ...a, _type: 'announcement', _link: '/announcements' })),
            messages: (messages as any[]).map(m => ({ ...m, _type: 'message', _link: `/c/${m.conversation?.id}` })),
            total: (tasks as any[]).length + (support as any[]).length + (announcements as any[]).length + (messages as any[]).length,
        });
    } catch (error) {
        console.error('[Search] Error:', error);
        return apiError('Search failed', 500);
    }
}
