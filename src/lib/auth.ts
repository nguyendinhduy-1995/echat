import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'echat-access-secret';
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'echat-refresh-secret';
const ACCESS_EXPIRES = process.env.JWT_ACCESS_EXPIRES_IN || '15m';
const REFRESH_EXPIRES = process.env.JWT_REFRESH_EXPIRES_IN || '7d';

// ---- Password hashing ----

export async function hashPassword(plain: string): Promise<string> {
    return bcrypt.hash(plain, 12);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
    return bcrypt.compare(plain, hash);
}

// ---- JWT tokens ----

export interface TokenPayload {
    userId: string;
    workspaceId: string;
    email: string;
    role: string;
    departmentId?: string | null;
}

export function signAccessToken(payload: TokenPayload): string {
    return jwt.sign(payload as object, ACCESS_SECRET, { expiresIn: ACCESS_EXPIRES as any });
}

export function signRefreshToken(payload: TokenPayload): string {
    return jwt.sign(payload as object, REFRESH_SECRET, { expiresIn: REFRESH_EXPIRES as any });
}

export function verifyAccessToken(token: string): TokenPayload {
    return jwt.verify(token, ACCESS_SECRET) as TokenPayload;
}

export function verifyRefreshToken(token: string): TokenPayload {
    return jwt.verify(token, REFRESH_SECRET) as TokenPayload;
}

// ---- Cookie helpers ----

export function getTokenFromHeader(authorization?: string | null): string | null {
    if (!authorization) return null;
    if (authorization.startsWith('Bearer ')) {
        return authorization.slice(7);
    }
    return null;
}
