import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest } from '@/lib/rbac';
import { apiSuccess, apiUnauthorized, parsePagination, paginatedResponse } from '@/lib/api-response';

// GET /api/signatures — List user's signature requests
export async function GET(req: NextRequest) {
    const user = await authenticateRequest(req);
    if (!user) return apiUnauthorized();

    const { searchParams } = new URL(req.url);
    const pagination = parsePagination(searchParams);
    const status = searchParams.get('status');

    const where: any = {
        signerId: user.userId,
        ...(status ? { status } : {}),
    };

    const [requests, total] = await Promise.all([
        prisma.signatureRequest.findMany({
            where,
            include: {
                document: {
                    select: {
                        id: true,
                        title: true,
                        status: true,
                        createdById: true,
                    },
                },
                signature: true,
            },
            orderBy: { createdAt: 'desc' },
            skip: pagination.skip,
            take: pagination.limit,
        }),
        prisma.signatureRequest.count({ where }),
    ]);

    return apiSuccess(paginatedResponse(requests, total, pagination));
}
