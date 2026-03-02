// Input validation schemas for API routes
// Lightweight validation without external dependencies

export function validateEmail(email: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function validateString(value: unknown, minLen = 1, maxLen = 10000): string | null {
    if (typeof value !== 'string') return null;
    const trimmed = value.trim();
    if (trimmed.length < minLen || trimmed.length > maxLen) return null;
    return trimmed;
}

export function validateId(value: unknown): string | null {
    if (typeof value !== 'string') return null;
    // UUID format
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) return value;
    return null;
}

export function validateEnum<T extends string>(value: unknown, validValues: T[]): T | null {
    if (typeof value !== 'string') return null;
    return validValues.includes(value as T) ? (value as T) : null;
}

export function validateInt(value: unknown, min = 0, max = 999999): number | null {
    const num = typeof value === 'string' ? parseInt(value) : typeof value === 'number' ? value : NaN;
    if (isNaN(num) || num < min || num > max) return null;
    return num;
}

export function validateDate(value: unknown): Date | null {
    if (!value) return null;
    const d = new Date(value as string);
    return isNaN(d.getTime()) ? null : d;
}

// Sanitize HTML to prevent XSS
export function sanitizeHtml(input: string): string {
    return input
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#x27;');
}

// Validate request body — returns parsed body or null
export function validateBody<T>(
    body: unknown,
    schema: Record<string, { required?: boolean; type: 'string' | 'number' | 'boolean' | 'date'; min?: number; max?: number; enum?: string[] }>
): T | null {
    if (!body || typeof body !== 'object') return null;
    const result: Record<string, unknown> = {};
    const obj = body as Record<string, unknown>;

    for (const [key, rules] of Object.entries(schema)) {
        const val = obj[key];
        if (rules.required && (val === undefined || val === null || val === '')) return null;
        if (val === undefined || val === null) continue;

        if (rules.type === 'string') {
            const s = validateString(val, rules.min || 0, rules.max || 10000);
            if (rules.required && !s) return null;
            if (rules.enum && s && !rules.enum.includes(s)) return null;
            result[key] = s;
        } else if (rules.type === 'number') {
            const n = validateInt(val, rules.min || 0, rules.max || 999999);
            if (rules.required && n === null) return null;
            result[key] = n;
        } else if (rules.type === 'boolean') {
            result[key] = Boolean(val);
        } else if (rules.type === 'date') {
            const d = validateDate(val);
            if (rules.required && !d) return null;
            result[key] = d;
        }
    }

    return result as T;
}
