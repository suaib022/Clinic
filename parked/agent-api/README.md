# Parked: Aura verified-patient API (not built, not deployed)

Moved out of the app on request; nothing here is compiled (`tsconfig.json` excludes `parked/`).
To switch it back on, move the folders back and add `AGENT_API_SECRET`:

- `app-api/[action]`  -> `app/api/agent/[action]`
- `app-pay/[token]`   -> `app/pay/[token]`
- `lib-agent/`        -> `lib/agent/` (register.ts now lives in `lib/patients/register.ts`; change the import in `actions.ts`)
- `tests/agent.test.ts` -> `tests/agent/`

n8n side: workflow "Aura patient tools v2 (site API)" and "Patient emails (Gmail)" are left unpublished.
