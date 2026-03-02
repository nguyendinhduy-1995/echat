import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { hashPassword } from '@/lib/auth';
import { authenticateRequest } from '@/lib/rbac';
import { logAudit, getClientIp, getUserAgent } from '@/lib/audit';
import { apiError, apiSuccess, apiUnauthorized, apiForbidden } from '@/lib/api-response';

// POST /api/admin/users/import — Import users from CSV
export async function POST(req: NextRequest) {
    const authUser = await authenticateRequest(req);
    if (!authUser) return apiUnauthorized();
    if (authUser.role !== 'ORG_ADMIN') return apiForbidden();

    try {
        const body = await req.json();
        const { users: csvUsers } = body;

        if (!Array.isArray(csvUsers) || csvUsers.length === 0) {
            return apiError('Users array is required', 400);
        }

        const results: { email: string; status: 'created' | 'skipped'; reason?: string }[] = [];

        for (const row of csvUsers) {
            const { email, displayName, phone, role, departmentName } = row;

            if (!email || !displayName) {
                results.push({ email: email || 'unknown', status: 'skipped', reason: 'Missing email or name' });
                continue;
            }

            // Check duplicate
            const existing = await prisma.user.findFirst({
                where: { workspaceId: authUser.workspaceId, email: email.toLowerCase().trim() },
            });

            if (existing) {
                results.push({ email, status: 'skipped', reason: 'Already exists' });
                continue;
            }

            // Find or skip department
            let departmentId: string | null = null;
            if (departmentName) {
                const dept = await prisma.department.findFirst({
                    where: { workspaceId: authUser.workspaceId, name: departmentName },
                });
                departmentId = dept?.id || null;
            }

            const passwordHash = await hashPassword('Echat@2026'); // Default password

            await prisma.user.create({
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
                            departmentId,
                        },
                    },
                },
            });

            results.push({ email, status: 'created' });
        }

        const created = results.filter(r => r.status === 'created').length;
        const skipped = results.filter(r => r.status === 'skipped').length;

        await logAudit({
            workspaceId: authUser.workspaceId,
            actorId: authUser.userId,
            action: 'user.import',
            entityType: 'User',
            meta: { totalRows: csvUsers.length, created, skipped },
            ipAddress: getClientIp(req),
            userAgent: getUserAgent(req),
        });

        return apiSuccess({ results, summary: { total: csvUsers.length, created, skipped } });
    } catch (error) {
        console.error('[Admin/Users/Import] Error:', error);
        return apiError('Internal server error', 500);
    }
}
