import { NextRequest } from 'next/server';
import { Role } from '@prisma/client';
import prisma from '@/lib/prisma';
import { authenticateRequest, hasPermission } from '@/lib/rbac';
import { apiError, apiSuccess, apiUnauthorized, apiForbidden, apiNotFound } from '@/lib/api-response';
import { logAudit, getClientIp, getUserAgent } from '@/lib/audit';

// GET /api/legal/documents/:id
export async function GET(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const user = await authenticateRequest(req);
    if (!user) return apiUnauthorized();

    const { id } = await params;
    const doc = await prisma.legalDocument.findUnique({
        where: { id },
        include: {
            template: { select: { id: true, name: true, category: true, formSchema: true } },
            versions: { orderBy: { version: 'desc' }, take: 5 },
            approvalSteps: { orderBy: { createdAt: 'desc' } },
            signatureRequests: {
                include: {
                    signature: true,
                },
                orderBy: { createdAt: 'asc' },
            },
        },
    });

    if (!doc || doc.workspaceId !== user.workspaceId) return apiNotFound();

    return apiSuccess(doc);
}

// PATCH /api/legal/documents/:id — Update document or change status
export async function PATCH(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const user = await authenticateRequest(req);
    if (!user) return apiUnauthorized();

    const { id } = await params;
    const doc = await prisma.legalDocument.findUnique({ where: { id } });
    if (!doc || doc.workspaceId !== user.workspaceId) return apiNotFound();

    const body = await req.json();
    const { title, content, status } = body;

    // Status transition validation
    const validTransitions: Record<string, string[]> = {
        DRAFT: ['IN_REVIEW'],
        IN_REVIEW: ['APPROVED', 'REJECTED', 'DRAFT'],
        APPROVED: ['ISSUED', 'DRAFT'],
        REJECTED: ['DRAFT'],
        ISSUED: [],
    };

    if (status && !validTransitions[doc.status]?.includes(status)) {
        return apiError(`Cannot transition from ${doc.status} to ${status}`, 400);
    }

    // Only LEGAL_HR or admin can approve/reject
    if (status && ['APPROVED', 'REJECTED'].includes(status)) {
        if (!hasPermission(user.role as Role, 'legal_documents', 'manage')) {
            return apiForbidden('Insufficient permissions');
        }
    }

    const updated = await prisma.legalDocument.update({
        where: { id },
        data: {
            ...(title !== undefined ? { title } : {}),
            ...(content !== undefined ? { content } : {}),
            ...(status ? { status: status as any } : {}),
        },
    });

    // Log approval step
    if (status) {
        const actionMap: Record<string, string> = {
            IN_REVIEW: 'SUBMIT_REVIEW',
            APPROVED: 'APPROVE',
            REJECTED: 'REJECT',
            ISSUED: 'ISSUE',
        };
        if (actionMap[status]) {
            await prisma.approvalStep.create({
                data: {
                    documentId: id,
                    action: actionMap[status] as any,
                    actorId: user.userId,
                    comment: body.comment || null,
                },
            });
        }
    }

    await logAudit({
        workspaceId: user.workspaceId,
        actorId: user.userId,
        action: status ? `legal_document.${status.toLowerCase()}` : 'legal_document.update',
        entityType: 'LegalDocument',
        entityId: id,
        meta: { title: updated.title, status: updated.status },
        ipAddress: getClientIp(req),
        userAgent: getUserAgent(req),
    });

    return apiSuccess(updated);
}
