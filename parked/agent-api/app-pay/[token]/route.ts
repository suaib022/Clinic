import { NextRequest, NextResponse } from 'next/server';
import { readToken } from '@/lib/agent/auth';
import { startPayment } from '@/lib/payment/start';
import { requestOrigin } from '@/lib/payment/http';

const page = (msg: string, status: number) =>
  new NextResponse(
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Payment</title>` +
    `<body style="font-family:Arial,sans-serif;background:#f3f6fb;display:grid;place-items:center;min-height:100vh;margin:0"><div style="background:#fff;border-top:6px solid #24BCE7;border-radius:12px;padding:32px;max-width:420px;text-align:center;color:#0E1954"><h2>${msg}</h2><p><a href="/" style="color:#0E1954">Back to the clinic site</a></p></div></body>`,
    { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } },
  );

/** Link from the confirmation email: starts the gateway payment for that appointment when opened. */
export async function GET(req: NextRequest, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const appointmentId = readToken(token, 'pay');
  if (!appointmentId) return page('This payment link is invalid or has expired.', 400);
  const r = await startPayment(appointmentId, requestOrigin(req));
  if (!r.success) return page(r.error, r.status);
  return NextResponse.redirect(r.gatewayUrl, 303);
}
