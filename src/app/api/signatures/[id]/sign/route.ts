import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest } from '@/lib/rbac';
import { apiError, apiSuccess, apiUnauthorized, apiForbidden, apiNotFound } from '@/lib/api-response';
import { logAudit, getClientIp, getUserAgent } from '@/lib/audit';

// POST /api/signatures/:id/sign — Sign or decline a document
export async function POST(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const user = await authenticateRequest(req);
    if (!user) return apiUnauthorized();

    const { id } = await params;

    const sigRequest = await prisma.signatureRequest.findUnique({
        where: { id },
        include: { document: true },
    });

    if (!sigRequest) return apiNotFound('Signature request not found');
    if (sigRequest.signerId !== user.userId) return apiForbidden('Not assigned to you');
    if (sigRequest.status !== 'PENDING') return apiError('Already processed', 400);

    const body = await req.json();
    const { signatureDataUrl, action } = body; // action: 'sign' | 'decline'

    if (action === 'decline') {
        await prisma.signatureRequest.update({
            where: { id },
            data: { status: 'DECLINED' as any },
        });

        await logAudit({
            workspaceId: user.workspaceId,
            actorId: user.userId,
            action: 'signature.decline',
            entityType: 'SignatureRequest',
            entityId: id,
            meta: { documentId: sigRequest.documentId },
            ipAddress: getClientIp(req),
            userAgent: getUserAgent(req),
        });

        return apiSuccess({ status: 'DECLINED' });
    }

    // Sign
    if (!signatureDataUrl) {
        return apiError('Signature image data is required', 400);
    }

    // Create signature record
    await prisma.signature.create({
        data: {
            requestId: id,
            signerId: user.userId,
            signatureImage: signatureDataUrl,
            signerName: user.email || 'Unknown',
            ipAddress: getClientIp(req) || '',
            pdfSha256: 'pending', // In production: hash the PDF content
        },
    });

    // Mark request as signed
    await prisma.signatureRequest.update({
        where: { id },
        data: { status: 'SIGNED' as any },
    });

    // Check if all signatures are complete
    const remaining = await prisma.signatureRequest.count({
        where: {
            documentId: sigRequest.documentId,
            status: 'PENDING',
        },
    });

    if (remaining === 0) {
        await prisma.legalDocument.update({
            where: { id: sigRequest.documentId },
            data: { status: 'ISSUED' },
        });
    }

    await logAudit({
        workspaceId: user.workspaceId,
        actorId: user.userId,
        action: 'signature.sign',
        entityType: 'SignatureRequest',
        entityId: id,
        meta: { documentId: sigRequest.documentId },
        ipAddress: getClientIp(req),
        userAgent: getUserAgent(req),
    });

    return apiSuccess({ status: 'SIGNED', allComplete: remaining === 0 });
}
