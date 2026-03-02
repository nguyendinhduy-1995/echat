import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest, isRoleAtLeast } from '@/lib/rbac';
import { apiError, apiSuccess, apiUnauthorized } from '@/lib/api-response';
import { Role } from '@prisma/client';

// GET /api/support/:id — Get detail with replies
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) return apiUnauthorized();
        const { id } = await params;

        const request = await prisma.supportRequest.findUnique({
            where: { id },
            include: { replies: { orderBy: { createdAt: 'asc' } } },
        });
        if (!request || request.workspaceId !== authUser.workspaceId) return apiError('Not found', 404);

        const userIds = [request.requesterId, request.handlerId, ...request.replies.map(r => r.userId)].filter(Boolean) as string[];
        const users = await prisma.user.findMany({
            where: { id: { in: [...new Set(userIds)] } },
            select: { id: true, displayName: true, email: true },
        });
        const userMap = Object.fromEntries(users.map(u => [u.id, u]));

        return apiSuccess({
            ...request,
            requester: userMap[request.requesterId],
            handler: request.handlerId ? userMap[request.handlerId] : null,
            replies: request.replies.map(r => ({ ...r, user: userMap[r.userId] })),
        });
    } catch (error) {
        return apiError('Internal server error', 500);
    }
}

// PATCH /api/support/:id — Update status, assign handler, resolve
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) return apiUnauthorized();
        const { id } = await params;

        const request = await prisma.supportRequest.findUnique({ where: { id } });
        if (!request || request.workspaceId !== authUser.workspaceId) return apiError('Not found', 404);

        // Only managers can update support requests
        if (!isRoleAtLeast(authUser.role as Role, Role.MANAGER)) {
            return apiError('Không có quyền cập nhật yêu cầu', 403);
        }

        const body = await req.json();
        const data: any = {};

        if (body.status) {
            data.status = body.status;
            if (body.status === 'IN_PROGRESS' && !request.handlerId) data.handlerId = authUser.userId;
            if (body.status === 'RESOLVED') data.resolvedAt = new Date();
        }
        if (body.resolution !== undefined) data.resolution = body.resolution;
        if (body.handlerId) data.handlerId = body.handlerId;

        const updated = await prisma.supportRequest.update({ where: { id }, data });
        return apiSuccess(updated);
    } catch (error) {
        return apiError('Internal server error', 500);
    }
}
