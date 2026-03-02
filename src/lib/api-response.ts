import { NextResponse } from 'next/server';

// ---- Standard API response helpers ----

export function apiSuccess<T>(data: T, status = 200): NextResponse {
    return NextResponse.json({ success: true, data }, { status });
}

export function apiError(message: string, status = 400, details?: unknown): NextResponse {
    return NextResponse.json(
        { success: false, error: message, ...(details ? { details } : {}) },
        { status }
    );
}

export function apiCreated<T>(data: T): NextResponse {
    return NextResponse.json({ success: true, data }, { status: 201 });
}

export function apiNotFound(message = 'Resource not found'): NextResponse {
    return apiError(message, 404);
}

export function apiUnauthorized(message = 'Authentication required'): NextResponse {
    return apiError(message, 401);
}

export function apiForbidden(message = 'Insufficient permissions'): NextResponse {
    return apiError(message, 403);
}

// ---- Pagination helpers ----

export interface PaginationParams {
    page: number;
    limit: number;
    skip: number;
}

export function parsePagination(searchParams: URLSearchParams): PaginationParams {
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '20', 10)));
    const skip = (page - 1) * limit;
    return { page, limit, skip };
}

export function paginatedResponse<T>(
    data: T[],
    total: number,
    pagination: PaginationParams
) {
    return {
        items: data,
        pagination: {
            page: pagination.page,
            limit: pagination.limit,
            total,
            totalPages: Math.ceil(total / pagination.limit),
        },
    };
}
