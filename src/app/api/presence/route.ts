import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest } from '@/lib/rbac';

// POST — Update user presence (heartbeat)
export async function POST(req: NextRequest) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        await (prisma as any).userPresence.upsert({
            where: { userId: authUser.userId },
            create: { userId: authUser.userId, isOnline: true, lastSeen: new Date() },
            update: { isOnline: true, lastSeen: new Date() },
        });

        return NextResponse.json({ ok: true });
    } catch (error) {
        return NextResponse.json({ error: 'Failed' }, { status: 500 });
    }
}

// GET — Get online users
export async function GET(req: NextRequest) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const threshold = new Date(Date.now() - 2 * 60 * 1000);

        const presences = await (prisma as any).userPresence.findMany({
            where: { lastSeen: { gte: threshold } },
            select: { userId: true, lastSeen: true },
        });

        const onlineUserIds = presences.map((p: any) => p.userId);
        return NextResponse.json({ onlineUserIds });
    } catch (error) {
        return NextResponse.json({ error: 'Failed' }, { status: 500 });
    }
}
