import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest } from '@/lib/rbac';
import { apiError, apiSuccess, apiCreated, apiUnauthorized, parsePagination, paginatedResponse } from '@/lib/api-response';
import { logAudit, getClientIp, getUserAgent } from '@/lib/audit';

// GET /api/knowledge — List knowledge docs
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

    const [docs, total] = await Promise.all([
        prisma.knowledgeDoc.findMany({
            where,
            orderBy: { createdAt: 'desc' },
            skip: pagination.skip,
            take: pagination.limit,
        }),
        prisma.knowledgeDoc.count({ where }),
    ]);

    return apiSuccess(paginatedResponse(docs, total, pagination));
}

// POST /api/knowledge — Upload a knowledge document
export async function POST(req: NextRequest) {
    const user = await authenticateRequest(req);
    if (!user) return apiUnauthorized();

    try {
        const body = await req.json();
        const { title, fileName, fileKey, mimeType, visibility, allowedDepartmentIds, allowedRoles } = body;

        if (!title || !fileName || !fileKey) {
            return apiError('Title, fileName, and fileKey are required', 400);
        }

        const doc = await prisma.knowledgeDoc.create({
            data: {
                workspaceId: user.workspaceId,
                title,
                fileName,
                fileKey,
                mimeType: mimeType || 'application/octet-stream',
                visibility: visibility || 'ALL',
                allowedDepartmentIds: allowedDepartmentIds || [],
                allowedRoles: allowedRoles || [],
                status: 'DRAFT' as any,
                indexingStatus: 'PENDING',
            },
        });

        await logAudit({
            workspaceId: user.workspaceId,
            actorId: user.userId,
            action: 'knowledge.upload',
            entityType: 'KnowledgeDoc',
            entityId: doc.id,
            meta: { title, fileName },
            ipAddress: getClientIp(req),
            userAgent: getUserAgent(req),
        });

        return apiCreated(doc);
    } catch (error) {
        console.error('[Knowledge] Upload error:', error);
        return apiError('Failed to upload document', 500);
    }
}
