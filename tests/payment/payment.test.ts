import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const db = vi.hoisted(() => ({ payment: null as any, updates: [] as { table: string; values: any }[] }));

vi.mock('@/lib/supabase/admin', () => ({
    supabaseAdmin: {
        from: (table: string) => {
            const chain: any = {
                select: () => chain, eq: () => chain, neq: () => chain, not: () => chain,
                maybeSingle: async () => ({ data: db.payment, error: null }),
                update: (values: any) => { db.updates.push({ table, values }); return chain; },
                insert: async () => ({ error: null }),
                then: (done: any) => done({ data: [{}], error: null }),
            };
            return chain;
        },
    },
}));

import { handlePaymentSuccess } from '@/lib/payment/sslcommerz';
import { requestOrigin } from '@/lib/payment/http';

const gateway = (reply: object) => vi.stubGlobal('fetch', vi.fn(async () => ({ json: async () => reply })));
const valid = { status: 'VALID', tran_id: 'T1', amount: '1200.00', currency_type: 'BDT', currency_amount: '1200.00' };

beforeEach(() => {
    db.payment = { appointment_id: 'A1', doctor_id: 'D1', amount: 1200, status: 'pending' };
    db.updates = [];
});

describe('handlePaymentSuccess', () => {
    it('marks the stored appointment paid after SSLCommerz confirms, ignoring the posted one', async () => {
        gateway(valid);
        const result = await handlePaymentSuccess({ tran_id: 'T1', val_id: 'V', value_a: 'SOMEONE-ELSE' });
        expect(result.appointmentId).toBe('A1');
        expect(db.updates.map((u) => u.table)).toEqual(['payments', 'appointments']);
    });

    it.each([
        ['an invalid reply', { status: 'INVALID_TRANSACTION' }],
        ['another transaction', { ...valid, tran_id: 'T2' }],
        ['a smaller amount', { ...valid, currency_amount: '10.00' }],
    ])('changes nothing for %s', async (_name, reply) => {
        gateway(reply);
        await expect(handlePaymentSuccess({ tran_id: 'T1', val_id: 'V', amount: '1200' })).rejects.toThrow();
        expect(db.updates).toEqual([]);
    });

    it('rejects a transaction we never started', async () => {
        db.payment = null;
        await expect(handlePaymentSuccess({ tran_id: 'FAKE', val_id: 'V' })).rejects.toThrow('Unknown');
    });
});

describe('requestOrigin', () => {
    it('uses the public host behind a proxy, not the internal one', () => {
        const req = new NextRequest('http://localhost:3000/api/payment/initiate', {
            headers: { 'x-forwarded-host': 'clinic.netlify.app', 'x-forwarded-proto': 'https' },
        });
        expect(requestOrigin(req)).toBe('https://clinic.netlify.app');
    });
});
