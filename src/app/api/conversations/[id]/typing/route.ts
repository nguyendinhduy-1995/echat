import { NextRequest } from 'next/server';
import { authenticateRequest } from '@/lib/rbac';
import { apiError, apiSuccess, apiUnauthorized } from '@/lib/api-response';

// In-memory typing indicator store (would be Redis in production)
const typingUsers: Map<string, { userId: string; displayName: string; expiresAt: number }[]> = new Map();

// POST /api/conversations/:id/typing — Signal typing
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) return apiUnauthorized();

        const { id: conversationId } = await params;
        const now = Date.now();
        const expiresAt = now + 4000; // 4 seconds TTL

        const current = typingUsers.get(conversationId) || [];
        // Remove expired + current user
        const filtered = current.filter(t => t.expiresAt > now && t.userId !== authUser.userId);
        filtered.push({ userId: authUser.userId, displayName: (authUser as any).displayName || '', expiresAt });
        typingUsers.set(conversationId, filtered);

        return apiSuccess({ ok: true });
    } catch (error) {
        return apiError('Internal server error', 500);
    }
}

// GET /api/conversations/:id/typing — Get who's typing
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) return apiUnauthorized();

        const { id: conversationId } = await params;
        const now = Date.now();
        const current = (typingUsers.get(conversationId) || [])
            .filter(t => t.expiresAt > now && t.userId !== authUser.userId);

        return apiSuccess(current.map(t => ({
            userId: t.userId,
            displayName: t.displayName,
        })));
    } catch (error) {
        return apiError('Internal server error', 500);
    }
}
