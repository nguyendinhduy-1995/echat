import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest, hasPermission } from '@/lib/rbac';
import { apiError, apiSuccess, apiCreated, apiUnauthorized, apiForbidden, parsePagination, paginatedResponse } from '@/lib/api-response';
import { logAudit, getClientIp, getUserAgent } from '@/lib/audit';

// GET /api/legal/templates — List legal templates
export async function GET(req: NextRequest) {
    const user = await authenticateRequest(req);
    if (!user) return apiUnauthorized();

    const { searchParams } = new URL(req.url);
    const pagination = parsePagination(searchParams);
    const category = searchParams.get('category');
    const search = searchParams.get('search');

    const where: any = {
        workspaceId: user.workspaceId,
        ...(category ? { category } : {}),
        ...(search ? {
            OR: [
                { name: { contains: search, mode: 'insensitive' } },
                { description: { contains: search, mode: 'insensitive' } },
            ],
        } : {}),
    };

    const [templates, total] = await Promise.all([
        prisma.legalTemplate.findMany({
            where,
            orderBy: { createdAt: 'desc' },
            skip: pagination.skip,
            take: pagination.limit,
            select: {
                id: true,
                name: true,
                description: true,
                category: true,
                formSchema: true,
                isActive: true,
                createdAt: true,
                updatedAt: true,
            },
        }),
        prisma.legalTemplate.count({ where }),
    ]);

    return apiSuccess(paginatedResponse(templates, total, pagination));
}

// POST /api/legal/templates — Create template
export async function POST(req: NextRequest) {
    const user = await authenticateRequest(req);
    if (!user) return apiUnauthorized();
    if (!hasPermission(user.role as any, 'legal_templates', 'create')) return apiForbidden();

    try {
        const body = await req.json();
        const { name, description, category, formSchema, promptTemplate } = body;

        if (!name || !promptTemplate) {
            return apiError('Name and promptTemplate are required', 400);
        }

        const template = await prisma.legalTemplate.create({
            data: {
                workspaceId: user.workspaceId,
                name,
                description: description || null,
                category: category || 'general',
                formSchema: formSchema || {},
                promptTemplate,
            },
        });

        await logAudit({
            workspaceId: user.workspaceId,
            actorId: user.userId,
            action: 'legal_template.create',
            entityType: 'LegalTemplate',
            entityId: template.id,
            meta: { name, category },
            ipAddress: getClientIp(req),
            userAgent: getUserAgent(req),
        });

        return apiCreated(template);
    } catch (error) {
        console.error('[Legal] Template create error:', error);
        return apiError('Failed to create template', 500);
    }
}
