// Environment validation — run at app startup
const required = ['DATABASE_URL', 'JWT_SECRET', 'JWT_REFRESH_SECRET'];

export function validateEnv() {
    const missing = required.filter(key => !process.env[key]);
    if (missing.length > 0) {
        console.error(`[ENV] Missing required environment variables: ${missing.join(', ')}`);
        if (process.env.NODE_ENV === 'production') {
            throw new Error(`Missing required env vars: ${missing.join(', ')}`);
        }
    }

    // Validate JWT_SECRET strength in production
    if (process.env.NODE_ENV === 'production') {
        if (process.env.JWT_SECRET && process.env.JWT_SECRET.length < 32) {
            console.warn('[ENV] JWT_SECRET should be at least 32 characters in production');
        }
        if (process.env.DATABASE_URL?.includes('localhost')) {
            console.warn('[ENV] DATABASE_URL points to localhost in production — is this intentional?');
        }
    }

    return true;
}

// Auto-validate on import
if (typeof window === 'undefined') {
    try { validateEnv(); } catch { /* handled above */ }
}
