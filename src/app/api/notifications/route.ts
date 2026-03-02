import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest } from '@/lib/rbac';
import { apiError, apiSuccess, apiUnauthorized } from '@/lib/api-response';

// GET /api/notifications — List user's notifications
export async function GET(req: NextRequest) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) return apiUnauthorized();

        const limit = parseInt(req.nextUrl.searchParams.get('limit') || '30');
        const unreadOnly = req.nextUrl.searchParams.get('unread') === 'true';

        const where: any = { userId: authUser.userId };
        if (unreadOnly) where.isRead = false;

        const notifications = await prisma.notification.findMany({
            where,
            orderBy: { createdAt: 'desc' },
            take: limit,
        });

        // Fetch actor info
        const actorIds = [...new Set(notifications.map(n => n.actorId).filter(Boolean) as string[])];
        const actors = actorIds.length > 0 ? await prisma.user.findMany({
            where: { id: { in: actorIds } },
            select: { id: true, displayName: true, avatarUrl: true },
        }) : [];
        const actorMap = Object.fromEntries(actors.map(u => [u.id, u]));

        const unreadCount = await prisma.notification.count({
            where: { userId: authUser.userId, isRead: false },
        });

        return apiSuccess({
            notifications: notifications.map(n => ({
                ...n,
                actor: n.actorId ? actorMap[n.actorId] || null : null,
            })),
            unreadCount,
        });
    } catch (error) {
        console.error('[Notifications] Error:', error);
        return apiError('Internal server error', 500);
    }
}

// PATCH /api/notifications — Mark as read (all or by IDs)
export async function PATCH(req: NextRequest) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) return apiUnauthorized();

        const body = await req.json();
        const { ids, markAll } = body;

        if (markAll) {
            await prisma.notification.updateMany({
                where: { userId: authUser.userId, isRead: false },
                data: { isRead: true },
            });
        } else if (ids?.length > 0) {
            await prisma.notification.updateMany({
                where: { id: { in: ids }, userId: authUser.userId },
                data: { isRead: true },
            });
        }

        const unreadCount = await prisma.notification.count({
            where: { userId: authUser.userId, isRead: false },
        });

        return apiSuccess({ unreadCount });
    } catch (error) {
        return apiError('Internal server error', 500);
    }
}
