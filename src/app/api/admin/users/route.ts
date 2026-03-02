import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { hashPassword } from '@/lib/auth';
import { authenticateRequest } from '@/lib/rbac';
import { logAudit, getClientIp, getUserAgent } from '@/lib/audit';
import { apiError, apiSuccess, apiCreated, apiUnauthorized, apiForbidden, parsePagination, paginatedResponse } from '@/lib/api-response';
import { Role } from '@prisma/client';

// GET /api/admin/users — List users
export async function GET(req: NextRequest) {
    const user = await authenticateRequest(req);
    if (!user) return apiUnauthorized();
    if (user.role !== 'ORG_ADMIN' && user.role !== 'MANAGER') return apiForbidden();

    const { searchParams } = new URL(req.url);
    const pagination = parsePagination(searchParams);
    const search = searchParams.get('search') || '';
    const status = searchParams.get('status') || undefined;
    const departmentId = searchParams.get('departmentId') || undefined;
    const role = searchParams.get('role') as Role | undefined;

    const where: any = {
        workspaceId: user.workspaceId,
        ...(search ? {
            OR: [
                { email: { contains: search, mode: 'insensitive' } },
                { displayName: { contains: search, mode: 'insensitive' } },
            ],
        } : {}),
        ...(status ? { status } : {}),
    };

    const [users, total] = await Promise.all([
        prisma.user.findMany({
            where,
            include: {
                memberships: {
                    where: { workspaceId: user.workspaceId },
                    include: { department: true },
                    take: 1,
                },
            },
            skip: pagination.skip,
            take: pagination.limit,
            orderBy: { createdAt: 'desc' },
        }),
        prisma.user.count({ where }),
    ]);

    // Filter by department or role if specified (post-filtering via membership)
    let filtered = users;
    if (departmentId) {
        filtered = filtered.filter(u => u.memberships[0]?.departmentId === departmentId);
    }
    if (role) {
        filtered = filtered.filter(u => u.memberships[0]?.role === role);
    }

    const result = filtered.map(u => ({
        id: u.id,
        email: u.email,
        displayName: u.displayName,
        avatarUrl: u.avatarUrl,
        phone: u.phone,
        status: u.status,
        role: u.memberships[0]?.role || 'EMPLOYEE',
        departmentId: u.memberships[0]?.departmentId,
        departmentName: u.memberships[0]?.department?.name,
        createdAt: u.createdAt,
    }));

    return apiSuccess(paginatedResponse(result, total, pagination));
}

// POST /api/admin/users — Create user
export async function POST(req: NextRequest) {
    const authUser = await authenticateRequest(req);
    if (!authUser) return apiUnauthorized();
    if (authUser.role !== 'ORG_ADMIN') return apiForbidden();

    try {
        const body = await req.json();
        const { email, password, displayName, phone, role, departmentId } = body;

        if (!email || !password || !displayName) {
            return apiError('Email, password, and display name are required', 400);
        }

        if (password.length < 8) {
            return apiError('Password must be at least 8 characters', 400);
        }

        // Check duplicate email in workspace
        const existing = await prisma.user.findFirst({
            where: { workspaceId: authUser.workspaceId, email: email.toLowerCase().trim() },
        });
        if (existing) {
            return apiError('User with this email already exists in the workspace', 409);
        }

        // Validate department if provided
        if (departmentId) {
            const dept = await prisma.department.findFirst({
                where: { id: departmentId, workspaceId: authUser.workspaceId },
            });
            if (!dept) return apiError('Department not found', 400);
        }

        const passwordHash = await hashPassword(password);

        const newUser = await prisma.user.create({
            data: {
                workspaceId: authUser.workspaceId,
                email: email.toLowerCase().trim(),
                passwordHash,
                displayName,
                phone: phone || null,
                memberships: {
                    create: {
                        workspaceId: authUser.workspaceId,
                        role: role || 'EMPLOYEE',
                        departmentId: departmentId || null,
                    },
                },
            },
            include: {
                memberships: {
                    include: { department: true },
                    take: 1,
                },
            },
        });

        await logAudit({
            workspaceId: authUser.workspaceId,
            actorId: authUser.userId,
            action: 'user.create',
            entityType: 'User',
            entityId: newUser.id,
            meta: { email: newUser.email, role: role || 'EMPLOYEE' },
            ipAddress: getClientIp(req),
            userAgent: getUserAgent(req),
        });

        return apiCreated({
            id: newUser.id,
            email: newUser.email,
            displayName: newUser.displayName,
            role: newUser.memberships[0]?.role,
            departmentName: newUser.memberships[0]?.department?.name,
        });
    } catch (error) {
        console.error('[Admin/Users] Create error:', error);
        return apiError('Internal server error', 500);
    }
}
