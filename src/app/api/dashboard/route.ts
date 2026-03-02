import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest } from '@/lib/rbac';
import { apiError, apiSuccess, apiUnauthorized } from '@/lib/api-response';

// GET /api/dashboard — Aggregate stats for current user
export async function GET(req: NextRequest) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) return apiUnauthorized();

        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

        // Tasks assigned to me
        const tasks = await (prisma as any).task.findMany({
            where: { workspaceId: authUser.workspaceId, assigneeId: authUser.userId },
            select: { id: true, status: true, deadline: true, title: true, priority: true },
        });

        const taskStats = {
            todo: tasks.filter((t: any) => t.status === 'TODO').length,
            inProgress: tasks.filter((t: any) => t.status === 'IN_PROGRESS').length,
            review: tasks.filter((t: any) => t.status === 'REVIEW').length,
            done: tasks.filter((t: any) => t.status === 'DONE').length,
            overdue: tasks.filter((t: any) => t.deadline < now && t.status !== 'DONE' && t.status !== 'CANCELLED').length,
            total: tasks.length,
        };

        // Upcoming deadlines (next 7 days)
        const sevenDaysLater = new Date(now.getTime() + 7 * 86400000);
        const upcomingTasks = tasks
            .filter((t: any) => t.deadline >= now && t.deadline <= sevenDaysLater && t.status !== 'DONE' && t.status !== 'CANCELLED')
            .sort((a: any, b: any) => a.deadline.getTime() - b.deadline.getTime())
            .slice(0, 5);

        // Support requests
        const supportRequests = await (prisma as any).supportRequest.findMany({
            where: { workspaceId: authUser.workspaceId, requesterId: authUser.userId },
            select: { id: true, status: true },
        });

        const supportStats = {
            open: supportRequests.filter((r: any) => r.status === 'OPEN').length,
            inProgress: supportRequests.filter((r: any) => r.status === 'IN_PROGRESS').length,
            resolved: supportRequests.filter((r: any) => r.status === 'RESOLVED').length,
        };

        // Unread notifications
        const unreadNotifications = await (prisma as any).notification.count({
            where: { userId: authUser.userId, isRead: false },
        });

        // New announcements (last 7 days)
        const recentAnnouncements = await (prisma as any).announcement.findMany({
            where: {
                workspaceId: authUser.workspaceId,
                publishedAt: { gte: new Date(now.getTime() - 7 * 86400000) },
                OR: [{ expiresAt: null }, { expiresAt: { gte: now } }],
            },
            orderBy: { publishedAt: 'desc' },
            take: 5,
            select: { id: true, title: true, priority: true, isPinned: true, publishedAt: true },
        });

        // Unread messages count
        const unreadMessages = await (prisma as any).conversationMember.findMany({
            where: { userId: authUser.userId, leftAt: null },
            select: { lastReadAt: true, conversation: { select: { _count: { select: { messages: true } } } } },
        });

        // Conversations count
        const totalConversations = unreadMessages.length;

        return apiSuccess({
            taskStats,
            upcomingTasks,
            supportStats,
            unreadNotifications,
            recentAnnouncements,
            totalConversations,
            greeting: getGreeting(),
        });
    } catch (error) {
        console.error('[Dashboard] Error:', error);
        return apiError('Internal server error', 500);
    }
}

function getGreeting(): string {
    const hour = new Date().getHours();
    if (hour < 12) return 'Chào buổi sáng';
    if (hour < 18) return 'Chào buổi chiều';
    return 'Chào buổi tối';
}
