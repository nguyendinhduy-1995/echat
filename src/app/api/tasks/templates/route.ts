import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest } from '@/lib/rbac';

// GET - List all templates
export async function GET(req: NextRequest) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const templates = await (prisma as any).taskTemplate.findMany({
            where: { workspaceId: authUser.workspaceId, isActive: true },
            orderBy: { createdAt: 'desc' },
        });

        return NextResponse.json(templates);
    } catch (error) {
        return NextResponse.json({ error: 'Failed to load templates' }, { status: 500 });
    }
}

// POST - Create a new template
export async function POST(req: NextRequest) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        // Check admin role
        const membership = await prisma.membership.findUnique({
            where: { workspaceId_userId: { workspaceId: authUser.workspaceId, userId: authUser.userId } },
        });
        if (membership?.role !== 'ORG_ADMIN') return NextResponse.json({ error: 'Admin only' }, { status: 403 });

        const body = await req.json();
        const { title, description, period, priority, checklistItems, tags } = body;
        if (!title) return NextResponse.json({ error: 'Title required' }, { status: 400 });

        const template = await (prisma as any).taskTemplate.create({
            data: {
                workspaceId: authUser.workspaceId,
                title,
                description: description || null,
                period: period || 'DAILY',
                priority: priority || 'MEDIUM',
                checklistItems: checklistItems || null,
                tags: tags || [],
                createdById: authUser.userId,
            },
        });

        return NextResponse.json(template);
    } catch (error) {
        return NextResponse.json({ error: 'Failed to create template' }, { status: 500 });
    }
}

// DELETE - Soft-delete a template
export async function DELETE(req: NextRequest) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const membership = await prisma.membership.findUnique({
            where: { workspaceId_userId: { workspaceId: authUser.workspaceId, userId: authUser.userId } },
        });
        if (membership?.role !== 'ORG_ADMIN') return NextResponse.json({ error: 'Admin only' }, { status: 403 });

        const { id } = await req.json();
        await (prisma as any).taskTemplate.update({
            where: { id },
            data: { isActive: false },
        });

        return NextResponse.json({ success: true });
    } catch (error) {
        return NextResponse.json({ error: 'Failed to delete template' }, { status: 500 });
    }
}
