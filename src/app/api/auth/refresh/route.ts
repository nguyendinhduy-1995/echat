import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { verifyRefreshToken, signAccessToken, signRefreshToken, TokenPayload } from '@/lib/auth';
import { apiError, apiSuccess } from '@/lib/api-response';

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const { refreshToken } = body;

        if (!refreshToken) {
            return apiError('Refresh token is required', 400);
        }

        let payload: TokenPayload;
        try {
            payload = verifyRefreshToken(refreshToken);
        } catch {
            return apiError('Invalid or expired refresh token', 401);
        }

        // Verify user still exists and is active
        const user = await prisma.user.findUnique({
            where: { id: payload.userId },
            include: {
                memberships: {
                    where: { workspaceId: payload.workspaceId, status: 'ACTIVE' },
                    take: 1,
                },
            },
        });

        if (!user || user.status !== 'ACTIVE') {
            return apiError('User account is no longer active', 403);
        }

        const membership = user.memberships[0];
        if (!membership) {
            return apiError('No active membership found', 403);
        }

        // Issue new token pair (role/department may have changed)
        const newPayload: TokenPayload = {
            userId: user.id,
            workspaceId: user.workspaceId,
            email: user.email,
            role: membership.role,
            departmentId: membership.departmentId,
        };

        const newAccessToken = signAccessToken(newPayload);
        const newRefreshToken = signRefreshToken(newPayload);

        return apiSuccess({
            accessToken: newAccessToken,
            refreshToken: newRefreshToken,
        });
    } catch (error) {
        console.error('[Auth/Refresh] Error:', error);
        return apiError('Internal server error', 500);
    }
}
