import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest, isRoleAtLeast } from '@/lib/rbac';
import { apiError, apiSuccess, apiUnauthorized } from '@/lib/api-response';
import { Role } from '@prisma/client';

// DELETE /api/announcements/:id — Only managers/admins
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) return apiUnauthorized();

        if (!isRoleAtLeast(authUser.role as Role, Role.MANAGER)) {
            return apiError('Không có quyền xóa thông báo', 403);
        }

        const { id } = await params;
        const ann = await prisma.announcement.findUnique({ where: { id } });
        if (!ann || ann.workspaceId !== authUser.workspaceId) return apiError('Not found', 404);

        await prisma.announcement.delete({ where: { id } });
        return apiSuccess({ deleted: true });
    } catch (error) {
        return apiError('Internal server error', 500);
    }
}

// PATCH /api/announcements/:id — Toggle pin or update (managers/admins only)
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) return apiUnauthorized();

        if (!isRoleAtLeast(authUser.role as Role, Role.MANAGER)) {
            return apiError('Không có quyền sửa thông báo', 403);
        }

        const { id } = await params;
        const ann = await prisma.announcement.findUnique({ where: { id } });
        if (!ann || ann.workspaceId !== authUser.workspaceId) return apiError('Not found', 404);

        const body = await req.json();
        const data: any = {};
        if (body.isPinned !== undefined) data.isPinned = body.isPinned;
        if (body.title) data.title = body.title;
        if (body.content) data.content = body.content;
        if (body.priority) data.priority = body.priority;

        const updated = await prisma.announcement.update({ where: { id }, data });
        return apiSuccess(updated);
    } catch (error) {
        return apiError('Internal server error', 500);
    }
}
