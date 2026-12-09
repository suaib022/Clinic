import { NextRequest, NextResponse } from 'next/server';
import { startPayment } from '@/lib/payment/start';
import { requestOrigin } from '@/lib/payment/http';

export async function POST(req: NextRequest) {
    try {
        const { appointment_id } = await req.json();
        if (!appointment_id) {
            return NextResponse.json({ success: false, error: 'appointment_id is required' }, { status: 400 });
        }
        const r = await startPayment(appointment_id, requestOrigin(req));
        if (!r.success) return NextResponse.json({ success: false, error: r.error }, { status: r.status });
        return NextResponse.json({ success: true, gatewayUrl: r.gatewayUrl, tran_id: r.tran_id, sessionkey: r.sessionkey });
    } catch (err: any) {
        console.error('Payment initiation error:', err);
        return NextResponse.json(
            { success: false, error: err?.message || 'Internal server error during payment initiation' },
            { status: 500 }
        );
    }
}
