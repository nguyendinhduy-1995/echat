import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest, isRoleAtLeast } from '@/lib/rbac';
import { apiError, apiSuccess, apiUnauthorized } from '@/lib/api-response';
import { Role } from '@prisma/client';

// GET /api/admin/settings — Get workspace AI settings
export async function GET(req: NextRequest) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) return apiUnauthorized();
        if (!isRoleAtLeast(authUser.role as Role, Role.ORG_ADMIN)) {
            return apiError('Chỉ Admin mới có quyền xem cài đặt', 403);
        }

        let settings = await prisma.workspaceSetting.findUnique({
            where: { workspaceId: authUser.workspaceId },
        });

        if (!settings) {
            settings = await prisma.workspaceSetting.create({
                data: { workspaceId: authUser.workspaceId },
            });
        }

        // Mask API key for security
        return apiSuccess({
            ...settings,
            aiApiKey: settings.aiApiKey ? '••••••••' + settings.aiApiKey.slice(-4) : null,
            hasApiKey: !!settings.aiApiKey,
        });
    } catch (error) {
        console.error('[Settings] GET error:', error);
        return apiError('Internal server error', 500);
    }
}

// PATCH /api/admin/settings — Update workspace AI settings
export async function PATCH(req: NextRequest) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) return apiUnauthorized();
        if (!isRoleAtLeast(authUser.role as Role, Role.ORG_ADMIN)) {
            return apiError('Chỉ Admin mới có quyền thay đổi cài đặt', 403);
        }

        const body = await req.json();
        const data: any = {};

        if (body.aiProvider !== undefined) data.aiProvider = body.aiProvider;
        if (body.aiApiKey !== undefined && body.aiApiKey !== '••••••••') {
            data.aiApiKey = body.aiApiKey || null; // empty string = remove key
        }
        if (body.aiModel !== undefined) data.aiModel = body.aiModel;
        if (body.aiSystemPrompt !== undefined) data.aiSystemPrompt = body.aiSystemPrompt;
        if (body.aiAssistantName !== undefined) data.aiAssistantName = body.aiAssistantName;
        if (body.aiKbOnly !== undefined) data.aiKbOnly = body.aiKbOnly;
        if (body.aiLogQueries !== undefined) data.aiLogQueries = body.aiLogQueries;

        const settings = await prisma.workspaceSetting.upsert({
            where: { workspaceId: authUser.workspaceId },
            update: data,
            create: { workspaceId: authUser.workspaceId, ...data },
        });

        return apiSuccess({
            ...settings,
            aiApiKey: settings.aiApiKey ? '••••••••' + settings.aiApiKey.slice(-4) : null,
            hasApiKey: !!settings.aiApiKey,
        });
    } catch (error) {
        console.error('[Settings] PATCH error:', error);
        return apiError('Internal server error', 500);
    }
}
