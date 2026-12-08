import { NextRequest, NextResponse } from 'next/server';

/** The address the browser used. Behind Netlify the real host is in the forwarded headers. */
export function requestOrigin(req: NextRequest): string {
    const host = (req.headers.get('x-forwarded-host') || req.headers.get('host') || req.nextUrl.host).split(',')[0].trim();
    const proto = (req.headers.get('x-forwarded-proto') || req.nextUrl.protocol).split(',')[0].trim().replace(':', '');
    return `${proto}://${host}`;
}

export async function parsePayload(req: NextRequest): Promise<Record<string, any>> {
    const type = req.headers.get('content-type') || '';
    if (type.includes('application/json')) return req.json();
    if (type.includes('form')) {
        const obj: Record<string, any> = {};
        (await req.formData()).forEach((val, key) => { obj[key] = typeof val === 'string' ? val : val.name; });
        return obj;
    }
    return Object.fromEntries(req.nextUrl.searchParams);
}

/** 303 turns the gateway's POST into a GET of our result page. */
export function toPage(req: NextRequest, path: string, params: Record<string, string | undefined> = {}) {
    const url = new URL(path, requestOrigin(req));
    for (const [key, value] of Object.entries(params)) if (value) url.searchParams.set(key, value);
    return NextResponse.redirect(url.toString(), 303);
}
