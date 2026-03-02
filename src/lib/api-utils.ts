// Compatibility shim — re-exports from api-response.ts and rbac.ts
// Many API routes import from '@/lib/api-utils', this file ensures they resolve correctly

export { apiSuccess, apiError, apiCreated, apiNotFound, apiUnauthorized, apiForbidden } from './api-response';
export { authenticateRequest } from './rbac';
