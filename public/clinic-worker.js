// Only provide a network failure screen. Never cache pages, visits, or API responses.
self.addEventListener('fetch', event => {
  const r = event.request;
  if (r.mode !== 'navigate' || r.method !== 'GET' || new URL(r.url).origin !== self.location.origin) return;
  event.respondWith(fetch(r).catch(() => new Response(
    '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Oushodh Clinic</title><main style="font:18px system-ui;margin:12vh auto;max-width:32rem;padding:24px;color:#08584d"><h1>Oushodh Clinic</h1><p>Offline. Reconnect to view your records.</p><p lang="bn">স্বাস্থ্য তথ্য দেখতে আবার ইন্টারনেটে সংযোগ করুন।</p><button onclick="location.reload()" style="padding:12px 24px">Try again · আবার চেষ্টা করুন</button></main></html>',
    {status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}}
  )));
});
