import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest, isRoleAtLeast } from '@/lib/rbac';
import { apiError, apiSuccess, apiUnauthorized } from '@/lib/api-response';
import { Role } from '@prisma/client';
import { createNotificationsForMany } from '@/lib/notifications';

// GET /api/announcements — List announcements
export async function GET(req: NextRequest) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) return apiUnauthorized();

        const announcements = await prisma.announcement.findMany({
            where: {
                workspaceId: authUser.workspaceId,
                OR: [
                    { expiresAt: null },
                    { expiresAt: { gte: new Date() } },
                ],
            },
            orderBy: [{ isPinned: 'desc' }, { publishedAt: 'desc' }],
            take: 50,
        });

        const authorIds = [...new Set(announcements.map(a => a.authorId))];
        const users = await prisma.user.findMany({
            where: { id: { in: authorIds } },
            select: { id: true, displayName: true },
        });
        const userMap = Object.fromEntries(users.map(u => [u.id, u]));

        return apiSuccess(announcements.map(a => ({
            ...a,
            author: userMap[a.authorId] || null,
        })));
    } catch (error) {
        console.error('[Announcements] Error:', error);
        return apiError('Internal server error', 500);
    }
}

// POST /api/announcements — Create announcement (manager/admin)
export async function POST(req: NextRequest) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) return apiUnauthorized();

        // Only managers and admins can create announcements
        if (!isRoleAtLeast(authUser.role as Role, Role.MANAGER)) {
            return apiError('Không có quyền đăng thông báo', 403);
        }

        const { title, content, priority, isPinned, departmentId, expiresAt } = await req.json();
        if (!title?.trim() || !content?.trim()) return apiError('title and content are required', 400);

        const announcement = await prisma.announcement.create({
            data: {
                workspaceId: authUser.workspaceId,
                title: title.trim(),
                content: content.trim(),
                priority: priority || 'NORMAL',
                isPinned: isPinned || false,
                authorId: authUser.userId,
                departmentId: departmentId || null,
                expiresAt: expiresAt ? new Date(expiresAt) : null,
            },
        });

        return apiSuccess(announcement);
    } catch (error) {
        console.error('[Announcements/Create] Error:', error);
        return apiError('Internal server error', 500);
    }
}
