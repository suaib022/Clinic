import { NextResponse } from 'next/server';
import { agentAuthorized } from '@/lib/agent/auth';
import * as actions from '@/lib/agent/actions';

const ACTIONS = { find: actions.find, verify: actions.verify, list: actions.list, book: actions.book, cancel: actions.cancel, reschedule: actions.reschedule } as const;

// Called only by the n8n webhooks that back Aura's tools. Fails closed without AGENT_API_SECRET.
export async function POST(req: Request, ctx: { params: Promise<{ action: string }> }) {
  if (!agentAuthorized(req)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 });
  const { action } = await ctx.params;
  const fn = (ACTIONS as Record<string, (b: Record<string, unknown>) => Promise<unknown>>)[action];
  if (!fn) return NextResponse.json({ ok: false, message: 'Unknown action' }, { status: 404 });
  try {
    return NextResponse.json(await fn(await req.json().catch(() => ({}))));
  } catch (e) {
    console.error(`[agent/${action}]`, (e as Error).message);
    return NextResponse.json({ ok: false, message: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}
