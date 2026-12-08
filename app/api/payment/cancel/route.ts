import { NextRequest } from 'next/server';
import { handlePaymentCancel } from '@/lib/payment/sslcommerz';
import { parsePayload, toPage } from '@/lib/payment/http';

export async function POST(req: NextRequest) {
    try {
        const result = await handlePaymentCancel(await parsePayload(req));
        return toPage(req, '/appointment/payment-failed', { appointment_id: result.appointmentId, tran_id: result.tran_id, error: result.error });
    } catch (err) {
        console.error('[SSLCommerz cancel]', err);
        return toPage(req, '/appointment/payment-failed', { error: 'The payment was not completed.' });
    }
}

export async function GET(req: NextRequest) {
    return toPage(req, '/appointment/payment-failed', Object.fromEntries(req.nextUrl.searchParams));
}
