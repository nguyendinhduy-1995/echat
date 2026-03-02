import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest } from '@/lib/rbac';

// GET /api/tasks/[id]/assignees — list additional assignees
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const { id: taskId } = await params;

        const assignees = await (prisma as any).taskAssignee.findMany({
            where: { taskId },
        });

        const userIds = assignees.map((a: any) => a.userId);
        const users = await prisma.user.findMany({
            where: { id: { in: userIds } },
            select: { id: true, displayName: true, email: true },
        });

        return NextResponse.json(users);
    } catch (error) {
        return NextResponse.json({ error: 'Failed' }, { status: 500 });
    }
}

// POST /api/tasks/[id]/assignees — add assignees
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const { id: taskId } = await params;
        const { userIds } = await req.json();

        if (!Array.isArray(userIds) || userIds.length === 0) {
            return NextResponse.json({ error: 'userIds required' }, { status: 400 });
        }

        const data = userIds.map((userId: string) => ({ taskId, userId }));

        for (const item of data) {
            await (prisma as any).taskAssignee.upsert({
                where: { taskId_userId: { taskId: item.taskId, userId: item.userId } },
                create: item,
                update: {},
            });
        }

        return NextResponse.json({ success: true, count: userIds.length });
    } catch (error) {
        return NextResponse.json({ error: 'Failed' }, { status: 500 });
    }
}

// DELETE /api/tasks/[id]/assignees — remove an assignee
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const { id: taskId } = await params;
        const { userId } = await req.json();

        await (prisma as any).taskAssignee.deleteMany({
            where: { taskId, userId },
        });

        return NextResponse.json({ success: true });
    } catch (error) {
        return NextResponse.json({ error: 'Failed' }, { status: 500 });
    }
}
