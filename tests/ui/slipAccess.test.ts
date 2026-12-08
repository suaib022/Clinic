import { describe, expect, it } from 'vitest';
import { slipViewer } from '@/lib/slipAccess';

describe('slipViewer', () => {
    it('allows admin and the booking patient only', () => {
        expect(slipViewer('admin', 'a', 'p')).toBe('admin');
        expect(slipViewer('patient', 'p', 'p')).toBe('patient');
        expect(slipViewer('patient', 'x', 'p')).toBeNull();
        expect(slipViewer('doctor', 'd', 'p')).toBeNull();
        expect(slipViewer('compounder', 'c', 'p')).toBeNull();
        expect(slipViewer('doctor', 'p', 'p')).toBeNull();
        expect(slipViewer(undefined, 'p', null)).toBeNull();
    });
});
