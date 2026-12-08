import { describe, expect, it } from 'vitest';
import { avatarError } from '@/lib/avatar';

describe('avatarError', () => {
    it('accepts only a small JPEG data URL', () => {
        expect(avatarError('data:image/jpeg;base64,abcd')).toBeNull();
        expect(avatarError('data:image/svg+xml;base64,abcd')).toBeTruthy();
        expect(avatarError('https://example.com/x.jpg')).toBeTruthy();
        expect(avatarError('data:image/jpeg;base64,' + 'a'.repeat(150_000))).toBeTruthy();
        expect(avatarError(null)).toBeTruthy();
    });
});
