import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest, apiSuccess, apiError } from '@/lib/api-utils';
import { createNotification } from '@/lib/notifications';

// GET /api/approvals — List approval items for current user
export async function GET(request: NextRequest) {
    const authUser = await authenticateRequest(request);
    if (!authUser) return apiError('Unauthorized', 401);

    const status = request.nextUrl.searchParams.get('status') || 'pending';

    try {
        // Get documents pending approval (status = PENDING_REVIEW)
        // and documents the user has worked on
        const pendingDocs = await (prisma as any).legalDocument.findMany({
            where: {
                workspaceId: authUser.workspaceId,
                ...(status === 'pending' ? { status: 'PENDING_REVIEW' } : status === 'approved' ? { status: 'APPROVED' } : {}),
            },
            include: {
                template: { select: { name: true } },
                approvalSteps: {
                    orderBy: { createdAt: 'desc' },
                    take: 1,
                    include: {
                        document: false,
                    },
                },
            },
            orderBy: { updatedAt: 'desc' },
            take: 50,
        });

        // Also get user's own submitted documents
        const myDocs = await (prisma as any).legalDocument.findMany({
            where: {
                workspaceId: authUser.workspaceId,
                createdById: authUser.userId,
                status: { in: ['PENDING_REVIEW', 'APPROVED', 'REJECTED'] },
            },
            include: {
                template: { select: { name: true } },
                approvalSteps: {
                    orderBy: { createdAt: 'desc' },
                    take: 1,
                },
            },
            orderBy: { updatedAt: 'desc' },
            take: 20,
        });

        // Get actor names for steps
        const actorIds = new Set<string>();
        [...pendingDocs, ...myDocs].forEach((d: any) => {
            d.approvalSteps.forEach((s: any) => actorIds.add(s.actorId));
            actorIds.add(d.createdById);
        });

        const users = await prisma.user.findMany({
            where: { id: { in: Array.from(actorIds) } },
            select: { id: true, displayName: true },
        });
        const userMap = Object.fromEntries(users.map(u => [u.id, u.displayName]));

        return apiSuccess({
            pending: pendingDocs.map((d: any) => ({
                id: d.id,
                title: d.title,
                docNumber: d.docNumber,
                status: d.status,
                templateName: d.template?.name || null,
                createdBy: userMap[d.createdById] || 'Unknown',
                lastAction: d.approvalSteps[0] ? {
                    action: d.approvalSteps[0].action,
                    actorName: userMap[d.approvalSteps[0].actorId] || 'Unknown',
                    comment: d.approvalSteps[0].comment,
                    createdAt: d.approvalSteps[0].createdAt,
                } : null,
                updatedAt: d.updatedAt,
            })),
            mySubmissions: myDocs.map((d: any) => ({
                id: d.id,
                title: d.title,
                docNumber: d.docNumber,
                status: d.status,
                templateName: d.template?.name || null,
                lastAction: d.approvalSteps[0] ? {
                    action: d.approvalSteps[0].action,
                    actorName: userMap[d.approvalSteps[0].actorId] || 'Unknown',
                    comment: d.approvalSteps[0].comment,
                    createdAt: d.approvalSteps[0].createdAt,
                } : null,
                updatedAt: d.updatedAt,
            })),
        });
    } catch (error) {
        console.error('[Approvals] Error:', error);
        return apiError('Internal error', 500);
    }
}

// POST /api/approvals — Submit approval action
export async function POST(request: NextRequest) {
    const authUser = await authenticateRequest(request);
    if (!authUser) return apiError('Unauthorized', 401);

    try {
        const { documentId, action, comment } = await request.json();
        if (!documentId || !action) return apiError('documentId and action required', 400);

        const validActions = ['SUBMIT_REVIEW', 'APPROVE', 'REJECT', 'ISSUE'];
        if (!validActions.includes(action)) return apiError('Invalid action', 400);

        // Check document exists
        const doc = await (prisma as any).legalDocument.findFirst({
            where: { id: documentId, workspaceId: authUser.workspaceId },
        });
        if (!doc) return apiError('Document not found', 404);

        // Check permission based on action
        const membership = await prisma.membership.findUnique({
            where: { workspaceId_userId: { workspaceId: authUser.workspaceId, userId: authUser.userId } },
        });

        if (action === 'SUBMIT_REVIEW') {
            // Only document creator can submit
            if (doc.createdById !== authUser.userId) return apiError('Only creator can submit', 403);
        } else if (['APPROVE', 'REJECT', 'ISSUE'].includes(action)) {
            // Only admin or manager can approve/reject
            if (!membership || !['ORG_ADMIN', 'MANAGER'].includes(membership.role)) {
                return apiError('Only admin/manager can approve', 403);
            }
        }

        // Determine new status
        let newStatus = doc.status;
        if (action === 'SUBMIT_REVIEW') newStatus = 'PENDING_REVIEW';
        else if (action === 'APPROVE') newStatus = 'APPROVED';
        else if (action === 'REJECT') newStatus = 'REJECTED';
        else if (action === 'ISSUE') newStatus = 'ISSUED';

        // Create approval step and update doc
        const [step] = await prisma.$transaction([
            prisma.approvalStep.create({
                data: {
                    documentId,
                    action,
                    actorId: authUser.userId,
                    comment: comment || null,
                },
            }),
            prisma.legalDocument.update({
                where: { id: documentId },
                data: { status: newStatus },
            }),
        ]);

        // Notify
        const actionLabels: Record<string, string> = {
            SUBMIT_REVIEW: 'được gửi để duyệt',
            APPROVE: 'đã được duyệt',
            REJECT: 'đã bị từ chối',
            ISSUE: 'đã được ban hành',
        };
        if (action !== 'SUBMIT_REVIEW' && doc.createdById !== authUser.userId) {
            createNotification({
                workspaceId: authUser.workspaceId,
                userId: doc.createdById,
                type: 'SYSTEM',
                title: `Văn bản "${doc.title}" ${actionLabels[action]}`,
                body: comment || undefined,
                link: '/docs',
                actorId: authUser.userId,
                entityId: doc.id,
            });
        }

        return apiSuccess({ step, newStatus });
    } catch (error) {
        console.error('[Approvals/POST] Error:', error);
        return apiError('Internal error', 500);
    }
}
