import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest } from '@/lib/rbac';
import { apiError, apiSuccess, apiUnauthorized, apiNotFound } from '@/lib/api-response';
import { logAudit, getClientIp, getUserAgent } from '@/lib/audit';

// PATCH /api/knowledge/:id
export async function PATCH(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const user = await authenticateRequest(req);
    if (!user) return apiUnauthorized();

    const { id } = await params;
    const doc = await prisma.knowledgeDoc.findUnique({ where: { id } });
    if (!doc || doc.workspaceId !== user.workspaceId) return apiNotFound();

    const body = await req.json();
    const { title, tags, status } = body;

    const updated = await prisma.knowledgeDoc.update({
        where: { id },
        data: {
            ...(title !== undefined ? { title } : {}),
            ...(tags !== undefined ? { tags } : {}),
            ...(status !== undefined ? { status } : {}),
        },
    });

    return apiSuccess(updated);
}

// DELETE /api/knowledge/:id
export async function DELETE(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const user = await authenticateRequest(req);
    if (!user) return apiUnauthorized();

    const { id } = await params;
    const doc = await prisma.knowledgeDoc.findUnique({ where: { id } });
    if (!doc || doc.workspaceId !== user.workspaceId) return apiNotFound();

    await prisma.knowledgeDoc.delete({ where: { id } });

    await logAudit({
        workspaceId: user.workspaceId,
        actorId: user.userId,
        action: 'knowledge.delete',
        entityType: 'KnowledgeDoc',
        entityId: id,
        meta: { title: doc.title },
        ipAddress: getClientIp(req),
        userAgent: getUserAgent(req),
    });

    return apiSuccess({ message: 'Document deleted' });
}
