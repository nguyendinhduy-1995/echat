import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest } from '@/lib/rbac';
import { apiError, apiSuccess, apiUnauthorized } from '@/lib/api-response';

// GET /api/tasks/[id]/checklist — get all checklist items
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const user = await authenticateRequest(req);
    if (!user) return apiUnauthorized();

    const { id } = await params;
    const items = await prisma.taskCheckItem.findMany({
        where: { taskId: id },
        orderBy: { sortOrder: 'asc' },
    });
    return apiSuccess(items);
}

// POST /api/tasks/[id]/checklist — add checklist item
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const user = await authenticateRequest(req);
    if (!user) return apiUnauthorized();

    const { id } = await params;
    const { text } = await req.json();
    if (!text?.trim()) return apiError('Text is required', 400);

    const maxOrder = await prisma.taskCheckItem.findFirst({
        where: { taskId: id },
        orderBy: { sortOrder: 'desc' },
        select: { sortOrder: true },
    });

    const item = await prisma.taskCheckItem.create({
        data: { taskId: id, text: text.trim(), sortOrder: (maxOrder?.sortOrder ?? -1) + 1 },
    });
    return apiSuccess(item);
}

// PATCH /api/tasks/[id]/checklist — toggle done
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const user = await authenticateRequest(req);
    if (!user) return apiUnauthorized();

    const { itemId, done } = await req.json();
    if (!itemId) return apiError('itemId is required', 400);

    const updated = await prisma.taskCheckItem.update({
        where: { id: itemId },
        data: { done: !!done },
    });
    return apiSuccess(updated);
}

// DELETE /api/tasks/[id]/checklist — delete item
export async function DELETE(req: NextRequest) {
    const user = await authenticateRequest(req);
    if (!user) return apiUnauthorized();

    const { searchParams } = new URL(req.url);
    const itemId = searchParams.get('itemId');
    if (!itemId) return apiError('itemId is required', 400);

    await prisma.taskCheckItem.delete({ where: { id: itemId } });
    return apiSuccess({ deleted: true });
}
