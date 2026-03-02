import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { verifyPassword, signAccessToken, signRefreshToken, TokenPayload } from '@/lib/auth';
import { logAudit, getClientIp, getUserAgent } from '@/lib/audit';
import { apiError, apiSuccess } from '@/lib/api-response';

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const { email, password } = body;

        if (!email || !password) {
            return apiError('Email and password are required', 400);
        }

        // Find user across workspaces
        const user = await prisma.user.findFirst({
            where: { email: email.toLowerCase().trim() },
            include: {
                memberships: {
                    where: { status: 'ACTIVE' },
                    include: { department: true },
                    take: 1,
                },
                workspace: true,
            },
        });

        if (!user) {
            return apiError('Invalid email or password', 401);
        }

        if (user.status === 'LOCKED') {
            return apiError('Account is locked. Contact your administrator.', 403);
        }

        if (user.status === 'DELETED') {
            return apiError('Invalid email or password', 401);
        }

        const isValidPassword = await verifyPassword(password, user.passwordHash);
        if (!isValidPassword) {
            return apiError('Invalid email or password', 401);
        }

        const membership = user.memberships[0];
        if (!membership) {
            return apiError('No active workspace membership found', 403);
        }

        const tokenPayload: TokenPayload = {
            userId: user.id,
            workspaceId: user.workspaceId,
            email: user.email,
            role: membership.role,
            departmentId: membership.departmentId,
        };

        const accessToken = signAccessToken(tokenPayload);
        const refreshToken = signRefreshToken(tokenPayload);

        // Audit log
        await logAudit({
            workspaceId: user.workspaceId,
            actorId: user.id,
            action: 'auth.login',
            entityType: 'User',
            entityId: user.id,
            ipAddress: getClientIp(req),
            userAgent: getUserAgent(req),
        });

        return apiSuccess({
            accessToken,
            refreshToken,
            user: {
                id: user.id,
                email: user.email,
                displayName: user.displayName,
                avatarUrl: user.avatarUrl,
                phone: user.phone,
                role: membership.role,
                departmentId: membership.departmentId,
                departmentName: membership.department?.name,
                workspace: {
                    id: user.workspace.id,
                    name: user.workspace.name,
                    domain: user.workspace.domain,
                    logoUrl: user.workspace.logoUrl,
                },
            },
        });
    } catch (error) {
        console.error('[Auth/Login] Error:', error);
        return apiError('Internal server error', 500);
    }
}
