import { Role } from '@prisma/client';
import { NextRequest, NextResponse } from 'next/server';
import { verifyAccessToken, getTokenFromHeader, TokenPayload } from './auth';
import prisma from './prisma';

// ---- Role hierarchy (higher = more permissions) ----
const ROLE_LEVEL: Record<Role, number> = {
    ORG_ADMIN: 100,
    MANAGER: 75,
    LEGAL_HR: 50,
    EMPLOYEE: 10,
};

// ---- Permission definitions ----
type Resource =
    | 'users'
    | 'departments'
    | 'workspace'
    | 'conversations'
    | 'messages'
    | 'knowledge_base'
    | 'ai_training'
    | 'legal_templates'
    | 'legal_documents'
    | 'signatures'
    | 'audit_logs'
    | 'settings';

type Action = 'create' | 'read' | 'update' | 'delete' | 'manage';

const PERMISSIONS: Record<string, Role[]> = {
    // Users
    'users:create': [Role.ORG_ADMIN],
    'users:read': [Role.ORG_ADMIN, Role.MANAGER],
    'users:update': [Role.ORG_ADMIN],
    'users:delete': [Role.ORG_ADMIN],
    'users:manage': [Role.ORG_ADMIN],

    // Departments
    'departments:create': [Role.ORG_ADMIN, Role.MANAGER],
    'departments:read': [Role.ORG_ADMIN, Role.MANAGER, Role.LEGAL_HR, Role.EMPLOYEE],
    'departments:update': [Role.ORG_ADMIN, Role.MANAGER],
    'departments:delete': [Role.ORG_ADMIN],

    // Workspace
    'workspace:read': [Role.ORG_ADMIN, Role.MANAGER, Role.LEGAL_HR, Role.EMPLOYEE],
    'workspace:update': [Role.ORG_ADMIN],

    // Conversations & Messages
    'conversations:create': [Role.ORG_ADMIN, Role.MANAGER, Role.LEGAL_HR, Role.EMPLOYEE],
    'conversations:read': [Role.ORG_ADMIN, Role.MANAGER, Role.LEGAL_HR, Role.EMPLOYEE],
    'messages:create': [Role.ORG_ADMIN, Role.MANAGER, Role.LEGAL_HR, Role.EMPLOYEE],
    'messages:read': [Role.ORG_ADMIN, Role.MANAGER, Role.LEGAL_HR, Role.EMPLOYEE],

    // Knowledge Base
    'knowledge_base:create': [Role.ORG_ADMIN, Role.LEGAL_HR],
    'knowledge_base:read': [Role.ORG_ADMIN, Role.MANAGER, Role.LEGAL_HR, Role.EMPLOYEE],
    'knowledge_base:update': [Role.ORG_ADMIN, Role.LEGAL_HR],
    'knowledge_base:delete': [Role.ORG_ADMIN],
    'knowledge_base:manage': [Role.ORG_ADMIN],

    // AI Training
    'ai_training:manage': [Role.ORG_ADMIN],
    'ai_training:read': [Role.ORG_ADMIN, Role.MANAGER],

    // Legal Templates
    'legal_templates:create': [Role.ORG_ADMIN, Role.LEGAL_HR],
    'legal_templates:read': [Role.ORG_ADMIN, Role.MANAGER, Role.LEGAL_HR],
    'legal_templates:update': [Role.ORG_ADMIN, Role.LEGAL_HR],
    'legal_templates:delete': [Role.ORG_ADMIN],

    // Legal Documents
    'legal_documents:create': [Role.ORG_ADMIN, Role.MANAGER, Role.LEGAL_HR],
    'legal_documents:read': [Role.ORG_ADMIN, Role.MANAGER, Role.LEGAL_HR, Role.EMPLOYEE],
    'legal_documents:update': [Role.ORG_ADMIN, Role.MANAGER, Role.LEGAL_HR],
    'legal_documents:manage': [Role.ORG_ADMIN, Role.MANAGER],

    // Signatures
    'signatures:read': [Role.ORG_ADMIN, Role.MANAGER, Role.LEGAL_HR, Role.EMPLOYEE],
    'signatures:manage': [Role.ORG_ADMIN, Role.MANAGER],

    // Audit Logs
    'audit_logs:read': [Role.ORG_ADMIN],
    'audit_logs:manage': [Role.ORG_ADMIN],

    // Settings
    'settings:read': [Role.ORG_ADMIN],
    'settings:update': [Role.ORG_ADMIN],
};

// ---- Check permission ----
export function hasPermission(role: Role, resource: Resource, action: Action): boolean {
    const key = `${resource}:${action}`;
    const allowedRoles = PERMISSIONS[key];
    if (!allowedRoles) return false;
    return allowedRoles.includes(role);
}

export function isRoleAtLeast(userRole: Role, requiredRole: Role): boolean {
    return ROLE_LEVEL[userRole] >= ROLE_LEVEL[requiredRole];
}

// ---- Request authentication helper ----
export interface AuthenticatedUser extends TokenPayload {
    membershipId?: string;
}

export async function authenticateRequest(
    req: NextRequest
): Promise<AuthenticatedUser | null> {
    const authHeader = req.headers.get('authorization');
    const token = getTokenFromHeader(authHeader);

    if (!token) return null;

    try {
        const payload = verifyAccessToken(token);
        return payload;
    } catch {
        return null;
    }
}

// ---- API route protection wrapper ----
export function requireAuth(
    handler: (req: NextRequest, user: AuthenticatedUser) => Promise<NextResponse>,
    ...requiredRoles: Role[]
) {
    return async (req: NextRequest): Promise<NextResponse> => {
        const user = await authenticateRequest(req);

        if (!user) {
            return NextResponse.json(
                { error: 'Unauthorized', message: 'Authentication required' },
                { status: 401 }
            );
        }

        if (requiredRoles.length > 0 && !requiredRoles.includes(user.role as Role)) {
            return NextResponse.json(
                { error: 'Forbidden', message: 'Insufficient permissions' },
                { status: 403 }
            );
        }

        return handler(req, user);
    };
}

// ---- Require specific permission ----
export function requirePermission(
    handler: (req: NextRequest, user: AuthenticatedUser) => Promise<NextResponse>,
    resource: Resource,
    action: Action
) {
    return async (req: NextRequest): Promise<NextResponse> => {
        const user = await authenticateRequest(req);

        if (!user) {
            return NextResponse.json(
                { error: 'Unauthorized', message: 'Authentication required' },
                { status: 401 }
            );
        }

        if (!hasPermission(user.role as Role, resource, action)) {
            return NextResponse.json(
                { error: 'Forbidden', message: `Permission denied: ${resource}:${action}` },
                { status: 403 }
            );
        }

        return handler(req, user);
    };
}
