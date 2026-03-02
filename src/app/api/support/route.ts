import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest, isRoleAtLeast } from '@/lib/rbac';
import { apiError, apiSuccess, apiUnauthorized } from '@/lib/api-response';
import { Role } from '@prisma/client';
import { createNotificationsForMany } from '@/lib/notifications';

// GET /api/support — List support requests
export async function GET(req: NextRequest) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) return apiUnauthorized();

        const role = req.nextUrl.searchParams.get('role') || 'requester';
        const status = req.nextUrl.searchParams.get('status') || undefined;

        const where: any = { workspaceId: authUser.workspaceId };
        if (role === 'handler') {
            // Only managers can view all requests
            if (!isRoleAtLeast(authUser.role as Role, Role.MANAGER)) {
                return apiError('Không có quyền xem tất cả yêu cầu', 403);
            }
        } else {
            where.requesterId = authUser.userId;
        }
        if (status) where.status = status;

        const requests = await prisma.supportRequest.findMany({
            where,
            orderBy: [{ urgency: 'desc' }, { createdAt: 'desc' }],
            take: 100,
        });

        const userIds = [...new Set(requests.flatMap(r => [r.requesterId, r.handlerId].filter(Boolean) as string[]))];
        const users = await prisma.user.findMany({
            where: { id: { in: userIds } },
            select: { id: true, displayName: true, email: true },
        });
        const userMap = Object.fromEntries(users.map(u => [u.id, u]));

        const stats = {
            total: requests.length,
            open: requests.filter(r => r.status === 'OPEN').length,
            inProgress: requests.filter(r => r.status === 'IN_PROGRESS').length,
            resolved: requests.filter(r => r.status === 'RESOLVED').length,
        };

        return apiSuccess({
            requests: requests.map(r => ({
                ...r,
                requester: userMap[r.requesterId] || null,
                handler: r.handlerId ? userMap[r.handlerId] || null : null,
            })),
            stats,
        });
    } catch (error) {
        console.error('[Support/List] Error:', error);
        return apiError('Internal server error', 500);
    }
}

// POST /api/support — Create new support request
export async function POST(req: NextRequest) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) return apiUnauthorized();

        const { title, description, category, urgency } = await req.json();
        if (!title?.trim() || !description?.trim()) return apiError('title and description are required', 400);

        const request = await prisma.supportRequest.create({
            data: {
                workspaceId: authUser.workspaceId,
                title: title.trim(),
                description: description.trim(),
                category: category || 'OTHER',
                urgency: urgency || 'NORMAL',
                requesterId: authUser.userId,
            },
        });

        return apiSuccess(request);
    } catch (error) {
        console.error('[Support/Create] Error:', error);
        return apiError('Internal server error', 500);
    }
}
