import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest, apiSuccess, apiError } from '@/lib/api-utils';

// POST /api/typing — Signal typing (upsert presence with typing flag)
export async function POST(request: NextRequest) {
    const authUser = await authenticateRequest(request);
    if (!authUser) return apiError('Unauthorized', 401);

    try {
        const { conversationId } = await request.json();
        if (!conversationId) return apiError('conversationId required', 400);

        // Store typing status in UserPresence with metadata
        await (prisma as any).userPresence.upsert({
            where: { userId: authUser.userId },
            update: {
                status: 'ONLINE',
                lastSeen: new Date(),
                metadata: { typingIn: conversationId, typingAt: Date.now() },
            },
            create: {
                userId: authUser.userId,
                status: 'ONLINE',
                lastSeen: new Date(),
                metadata: { typingIn: conversationId, typingAt: Date.now() },
            },
        });

        return apiSuccess({ ok: true });
    } catch (error) {
        console.error('[Typing] Error:', error);
        return apiError('Internal error', 500);
    }
}

// GET /api/typing?conversationId=xxx — Get who is typing in a conversation
export async function GET(request: NextRequest) {
    const authUser = await authenticateRequest(request);
    if (!authUser) return apiError('Unauthorized', 401);

    const conversationId = request.nextUrl.searchParams.get('conversationId');
    if (!conversationId) return apiError('conversationId required', 400);

    try {
        const threshold = Date.now() - 5000; // typing expires after 5s
        const presences = await (prisma as any).userPresence.findMany({
            where: {
                user: { workspaceId: authUser.workspaceId },
                NOT: { userId: authUser.userId },
            },
            include: { user: { select: { displayName: true } } },
        });

        const typing = presences
            .filter((p: any) => {
                const meta = p.metadata as any;
                return meta?.typingIn === conversationId && meta?.typingAt > threshold;
            })
            .map((p: any) => ({ userId: p.userId, displayName: p.user.displayName }));

        return apiSuccess(typing);
    } catch (error) {
        console.error('[Typing/GET] Error:', error);
        return apiError('Internal error', 500);
    }
}
