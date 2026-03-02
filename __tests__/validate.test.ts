import { describe, it, expect } from 'vitest';
import { validateEmail, validateString, validateId, validateEnum, validateInt, sanitizeHtml } from '@/lib/validate';
import { rateLimit } from '@/lib/rate-limit';

describe('validate', () => {
    describe('validateEmail', () => {
        it('accepts valid emails', () => {
            expect(validateEmail('user@example.com')).toBe(true);
            expect(validateEmail('test@echat.vn')).toBe(true);
        });
        it('rejects invalid emails', () => {
            expect(validateEmail('')).toBe(false);
            expect(validateEmail('not-email')).toBe(false);
            expect(validateEmail('no@')).toBe(false);
        });
    });

    describe('validateString', () => {
        it('trims and validates length', () => {
            expect(validateString('  hello  ')).toBe('hello');
            expect(validateString('', 1)).toBeNull();
            expect(validateString('ab', 3)).toBeNull();
        });
        it('rejects non-strings', () => {
            expect(validateString(123)).toBeNull();
            expect(validateString(null)).toBeNull();
        });
    });

    describe('validateId', () => {
        it('accepts valid UUIDs', () => {
            expect(validateId('550e8400-e29b-41d4-a716-446655440000')).toBeTruthy();
        });
        it('rejects invalid UUIDs', () => {
            expect(validateId('not-a-uuid')).toBeNull();
            expect(validateId('')).toBeNull();
        });
    });

    describe('validateEnum', () => {
        it('accepts valid values', () => {
            expect(validateEnum('HIGH', ['LOW', 'MEDIUM', 'HIGH'])).toBe('HIGH');
        });
        it('rejects invalid values', () => {
            expect(validateEnum('INVALID', ['LOW', 'MEDIUM', 'HIGH'])).toBeNull();
        });
    });

    describe('validateInt', () => {
        it('parses and validates integers', () => {
            expect(validateInt('42')).toBe(42);
            expect(validateInt(5, 1, 10)).toBe(5);
        });
        it('rejects out of range', () => {
            expect(validateInt(-1, 0)).toBeNull();
            expect(validateInt(1000, 0, 100)).toBeNull();
        });
    });

    describe('sanitizeHtml', () => {
        it('escapes HTML entities', () => {
            expect(sanitizeHtml('<script>alert("xss")</script>')).toBe(
                '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;'
            );
        });
    });
});

describe('rateLimit', () => {
    it('allows requests within limit', () => {
        const result = rateLimit('test-key-1', 5, 60000);
        expect(result.allowed).toBe(true);
        expect(result.remaining).toBe(4);
    });

    it('blocks after limit exceeded', () => {
        const key = 'test-key-block-' + Date.now();
        for (let i = 0; i < 3; i++) rateLimit(key, 3, 60000);
        const result = rateLimit(key, 3, 60000);
        expect(result.allowed).toBe(false);
        expect(result.remaining).toBe(0);
    });
});
