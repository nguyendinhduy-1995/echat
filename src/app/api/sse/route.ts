import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest, apiError } from '@/lib/api-utils';

// GET /api/sse — Server-Sent Events stream for real-time updates
export async function GET(request: NextRequest) {
    const authUser = await authenticateRequest(request);
    if (!authUser) return apiError('Unauthorized', 401);

    const encoder = new TextEncoder();
    let closed = false;

    const stream = new ReadableStream({
        async start(controller) {
            // Send initial heartbeat
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'connected', userId: authUser.userId })}\n\n`));

            let lastCheck = new Date();
            const interval = setInterval(async () => {
                if (closed) { clearInterval(interval); return; }
                try {
                    // Check for new messages
                    const newMessages = await prisma.message.findMany({
                        where: {
                            conversation: {
                                members: { some: { userId: authUser.userId } },
                            },
                            createdAt: { gt: lastCheck },
                            senderId: { not: authUser.userId },
                        },
                        select: {
                            id: true,
                            conversationId: true,
                            content: true,
                            type: true,
                            createdAt: true,
                            sender: { select: { id: true, displayName: true } },
                        },
                        orderBy: { createdAt: 'asc' },
                        take: 20,
                    });

                    // Check for new notifications
                    const newNotifs = await prisma.notification.findMany({
                        where: {
                            userId: authUser.userId,
                            createdAt: { gt: lastCheck },
                        },
                        take: 10,
                        orderBy: { createdAt: 'desc' },
                    });

                    // Check typing indicators (presence metadata)
                    const typingUsers = await prisma.userPresence.findMany({
                        where: {
                            isOnline: true,
                            lastSeen: { gt: new Date(Date.now() - 5000) },
                            userId: { not: authUser.userId },
                        },
                        select: { userId: true, lastSeen: true },
                    });

                    lastCheck = new Date();

                    if (newMessages.length > 0) {
                        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'messages', data: newMessages })}\n\n`));
                    }
                    if (newNotifs.length > 0) {
                        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'notifications', data: newNotifs })}\n\n`));
                    }

                    // Heartbeat every cycle
                    controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'heartbeat', online: typingUsers.map(u => u.userId) })}\n\n`));
                } catch (err) {
                    console.error('[SSE] Error:', err);
                }
            }, 3000); // Check every 3 seconds

            // Cleanup on abort
            request.signal.addEventListener('abort', () => {
                closed = true;
                clearInterval(interval);
                controller.close();
            });
        },
    });

    return new NextResponse(stream, {
        headers: {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache, no-transform',
            'Connection': 'keep-alive',
            'X-Accel-Buffering': 'no',
        },
    });
}
