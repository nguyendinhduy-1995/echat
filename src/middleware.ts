import { NextRequest, NextResponse } from 'next/server';
import { verifyAccessToken, getTokenFromHeader } from '@/lib/auth';
import { rateLimit, rateLimitError } from '@/lib/rate-limit';

// Routes that don't require authentication
const PUBLIC_PATHS = [
    '/api/auth/login',
    '/api/auth/refresh',
    '/api/health',
    '/login',
    '/_next',
    '/favicon.ico',
    '/manifest.webmanifest',
    '/manifest.json',
    '/sw.js',
    '/icons',
];

export function middleware(req: NextRequest) {
    const { pathname } = req.nextUrl;

    // Allow public paths
    if (PUBLIC_PATHS.some(path => pathname.startsWith(path))) {
        return NextResponse.next();
    }

    // Allow static files
    if (pathname.includes('.') && !pathname.startsWith('/api/')) {
        return NextResponse.next();
    }

    // For API routes, check auth header
    if (pathname.startsWith('/api/')) {
        // Rate limiting
        const clientIp = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || 'unknown';
        const isAuthRoute = pathname.startsWith('/api/auth/');
        const limit = isAuthRoute ? 20 : 100; // Stricter for auth
        const rl = rateLimit(`${clientIp}:${isAuthRoute ? 'auth' : 'api'}`, limit, 60000);
        if (!rl.allowed) return rateLimitError(rl.resetAt);

        const authHeader = req.headers.get('authorization');
        const token = getTokenFromHeader(authHeader);

        if (!token) {
            return NextResponse.json(
                { success: false, error: 'Authentication required' },
                { status: 401 }
            );
        }

        try {
            const payload = verifyAccessToken(token);

            // Inject user info into request headers for downstream use
            const requestHeaders = new Headers(req.headers);
            requestHeaders.set('x-user-id', payload.userId);
            requestHeaders.set('x-workspace-id', payload.workspaceId);
            requestHeaders.set('x-user-role', payload.role);
            if (payload.departmentId) {
                requestHeaders.set('x-department-id', payload.departmentId);
            }

            return NextResponse.next({
                request: { headers: requestHeaders },
            });
        } catch {
            return NextResponse.json(
                { success: false, error: 'Invalid or expired token' },
                { status: 401 }
            );
        }
    }

    // For app pages (non-API), check for token in cookie or redirect to login
    // In production, we'd check a cookie. For now, let the client-side handle auth
    return NextResponse.next();
}

export const config = {
    matcher: [
        // Match all routes except static files and _next
        '/((?!_next/static|_next/image|favicon.ico).*)',
    ],
};
