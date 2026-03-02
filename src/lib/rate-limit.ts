// Simple in-memory rate limiter for API routes
// For production, use Redis-based rate limiting

const hits = new Map<string, { count: number; resetAt: number }>();

// Clean up expired entries periodically
setInterval(() => {
    const now = Date.now();
    for (const [key, val] of hits) {
        if (now > val.resetAt) hits.delete(key);
    }
}, 60000);

export function rateLimit(
    key: string,
    limit: number = 60,
    windowMs: number = 60000
): { allowed: boolean; remaining: number; resetAt: number } {
    const now = Date.now();
    const entry = hits.get(key);

    if (!entry || now > entry.resetAt) {
        hits.set(key, { count: 1, resetAt: now + windowMs });
        return { allowed: true, remaining: limit - 1, resetAt: now + windowMs };
    }

    entry.count++;
    const remaining = Math.max(0, limit - entry.count);
    return { allowed: entry.count <= limit, remaining, resetAt: entry.resetAt };
}

// Helper to create rate limit error response
export function rateLimitError(resetAt: number) {
    const retryAfter = Math.ceil((resetAt - Date.now()) / 1000);
    return new Response(JSON.stringify({ error: 'Too many requests' }), {
        status: 429,
        headers: {
            'Content-Type': 'application/json',
            'Retry-After': String(retryAfter),
            'X-RateLimit-Reset': String(Math.ceil(resetAt / 1000)),
        },
    });
}
