// Shared-secret check for /api/agent/*, plus short-lived signed tokens (verified patient, payment link).
import { createHmac, timingSafeEqual } from 'crypto';

const safeEq = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** n8n sends the secret in x-agent-secret. Fails closed when AGENT_API_SECRET is not set. */
export function agentAuthorized(req: Request): boolean {
  const secret = process.env.AGENT_API_SECRET;
  const given = req.headers.get('x-agent-secret') ?? '';
  return !!secret && secret.length >= 16 && safeEq(given, secret);
}

const key = () => process.env.AGENT_API_SECRET ?? '';

/** token = base64url(payload).signature; payload = "<purpose>:<id>:<expiryMs>" */
export function signToken(purpose: 'verified' | 'pay', id: string, ttlMs: number): string {
  if (key().length < 16) throw new Error('AGENT_API_SECRET is not set');
  const body = Buffer.from(`${purpose}:${id}:${Date.now() + ttlMs}`).toString('base64url');
  return `${body}.${createHmac('sha256', key()).update(body).digest('base64url')}`;
}

export function readToken(token: string, purpose: 'verified' | 'pay'): string | null {
  const [body, sig] = String(token ?? '').split('.');
  if (!body || !sig || key().length < 16) return null;
  if (!safeEq(sig, createHmac('sha256', key()).update(body).digest('base64url'))) return null;
  const [p, id, exp] = Buffer.from(body, 'base64url').toString().split(':');
  return p === purpose && Number(exp) > Date.now() ? id : null;
}
