import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest, hasPermission } from '@/lib/rbac';
import { apiError, apiSuccess, apiCreated, apiUnauthorized, apiForbidden, parsePagination, paginatedResponse } from '@/lib/api-response';
import { logAudit, getClientIp, getUserAgent } from '@/lib/audit';

// GET /api/legal/documents — List legal documents
export async function GET(req: NextRequest) {
    const user = await authenticateRequest(req);
    if (!user) return apiUnauthorized();

    const { searchParams } = new URL(req.url);
    const pagination = parsePagination(searchParams);
    const status = searchParams.get('status');

    const where: any = {
        workspaceId: user.workspaceId,
        ...(status ? { status } : {}),
    };

    // Non-admin users only see their own docs or approved/issued ones
    if (!hasPermission(user.role as any, 'legal_documents', 'read')) {
        where.OR = [
            { createdById: user.userId },
            { status: { in: ['APPROVED', 'ISSUED'] } },
        ];
    }

    const [documents, total] = await Promise.all([
        prisma.legalDocument.findMany({
            where,
            include: {
                template: { select: { id: true, name: true, category: true } },
            },
            orderBy: { updatedAt: 'desc' },
            skip: pagination.skip,
            take: pagination.limit,
        }),
        prisma.legalDocument.count({ where }),
    ]);

    return apiSuccess(paginatedResponse(documents, total, pagination));
}

// POST /api/legal/documents — Create document
export async function POST(req: NextRequest) {
    const user = await authenticateRequest(req);
    if (!user) return apiUnauthorized();

    try {
        const body = await req.json();
        const { templateId, title, formData, content } = body;

        if (!title) {
            return apiError('Title is required', 400);
        }

        const document = await prisma.legalDocument.create({
            data: {
                workspaceId: user.workspaceId,
                templateId: templateId || null,
                title,
                content: content || null,
                formData: formData ? (formData as any) : undefined,
                status: 'DRAFT',
                createdById: user.userId,
            },
        });

        await logAudit({
            workspaceId: user.workspaceId,
            actorId: user.userId,
            action: 'legal_document.create',
            entityType: 'LegalDocument',
            entityId: document.id,
            meta: { title, templateId },
            ipAddress: getClientIp(req),
            userAgent: getUserAgent(req),
        });

        return apiCreated(document);
    } catch (error) {
        console.error('[Legal] Document create error:', error);
        return apiError('Failed to create document', 500);
    }
}
