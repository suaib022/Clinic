import { NextRequest } from 'next/server';
import { handlePaymentSuccess } from '@/lib/payment/sslcommerz';
import { parsePayload, toPage } from '@/lib/payment/http';

export async function POST(req: NextRequest) {
    let payload: Record<string, any> = {};
    try {
        payload = await parsePayload(req);
        const result = await handlePaymentSuccess(payload);
        return toPage(req, '/appointment/confirmation', { appointment_id: result.appointmentId, tran_id: result.tran_id });
    } catch (err) {
        console.error('[SSLCommerz Success] Could not confirm', payload.tran_id, err);
        // verify=1: money may have been taken, so the page must not offer to pay again.
        return toPage(req, '/appointment/payment-failed', {
            tran_id: payload.tran_id,
            verify: '1',
            error: 'We could not confirm your payment yet.',
        });
    }
}

export async function GET(req: NextRequest) {
    return toPage(req, '/appointment/confirmation', Object.fromEntries(req.nextUrl.searchParams));
}
