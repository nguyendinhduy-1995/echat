import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest } from '@/lib/rbac';
import { apiError, apiSuccess, apiUnauthorized } from '@/lib/api-response';

// GET /api/users/online — Get online status of workspace users
export async function GET(req: NextRequest) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) return apiUnauthorized();

        // Get all workspace users
        const users = await prisma.user.findMany({
            where: { workspaceId: authUser.workspaceId, status: 'ACTIVE' },
            select: { id: true, displayName: true, updatedAt: true },
        });

        // Get presence data from heartbeat table
        const presences = await (prisma as any).userPresence.findMany({
            where: { userId: { in: users.map(u => u.id) } },
            select: { userId: true, lastSeen: true },
        });
        const presenceMap = new Map(presences.map((p: any) => [p.userId, p.lastSeen]));

        const twoMinAgo = new Date(Date.now() - 2 * 60 * 1000);

        return apiSuccess(users.map(u => {
            const lastSeen = presenceMap.get(u.id) || u.updatedAt;
            return {
                id: u.id,
                displayName: u.displayName,
                isOnline: lastSeen > twoMinAgo,
                lastSeen: lastSeen instanceof Date ? lastSeen.toISOString() : lastSeen,
            };
        }));
    } catch (error) {
        console.error('[Users/Online] Error:', error);
        return apiError('Internal server error', 500);
    }
}
