import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest } from '@/lib/rbac';
import { apiError, apiSuccess, apiCreated, apiUnauthorized } from '@/lib/api-response';

// POST /api/push/subscribe — Register push subscription
export async function POST(req: NextRequest) {
    const user = await authenticateRequest(req);
    if (!user) return apiUnauthorized();

    try {
        const body = await req.json();
        const { endpoint, keys } = body;

        if (!endpoint || !keys?.p256dh || !keys?.auth) {
            return apiError('Invalid push subscription', 400);
        }

        // Upsert by endpoint
        const sub = await prisma.pushSubscription.upsert({
            where: { userId_endpoint: { userId: user.userId, endpoint } },
            create: {
                userId: user.userId,
                endpoint,
                p256dh: keys.p256dh,
                auth: keys.auth,
            },
            update: {
                p256dh: keys.p256dh,
                auth: keys.auth,
            },
        });

        return apiCreated({ id: sub.id });
    } catch (error) {
        console.error('[Push] Subscribe error:', error);
        return apiError('Failed to save subscription', 500);
    }
}

// DELETE /api/push/subscribe — Unregister push subscription
export async function DELETE(req: NextRequest) {
    const user = await authenticateRequest(req);
    if (!user) return apiUnauthorized();

    const body = await req.json();
    const { endpoint } = body;

    if (endpoint) {
        await prisma.pushSubscription.deleteMany({
            where: { endpoint, userId: user.userId },
        });
    }

    return apiSuccess({ message: 'Unsubscribed' });
}
