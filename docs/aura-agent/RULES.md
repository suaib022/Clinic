# Aura Voice & Chat Agent — Rules (always follow)

These rules apply to every step of the Aura project: ElevenLabs agent, n8n workflows, Supabase access and the Next.js app.

## 1. Credits and cost (hard limits)
- **ElevenLabs:** do NOT run tests, simulations, previews, architect/AI-generated changes, outbound calls, or any conversation/session. Only read config and write config the user has approved.
- **n8n:** do NOT execute workflows or test runs (no `execute_workflow`, `test_workflow`, manual or live runs) unless the user approves that one run. Build and validate statically instead.
- **Prefer:** reading, static validation, and code review before any live action.
- Every paid action needs explicit approval first, with what it costs.

- **Clinic database: no changes.** Read-only queries only. No migrations, inserts, updates, or new tables without the user's explicit instruction in that turn.
- **Agent knowledge base:** FAQ and service information lives in the ElevenLabs knowledge base (full website sitemap added by the user). Procedures read from it. Do not copy it into the database.

## 2. Secrets
- Never type, paste, print or commit API keys, service-role keys, DB passwords or PINs.
- Supabase keys and DB passwords go into **n8n credentials** and **ElevenLabs secrets** by the user, through their UI. Give the user the exact steps; do not enter them yourself.
- Never put secrets in workflow JSON, prompts, tool descriptions, logs or chat.
- Patient PINs and UHIDs are never read aloud in full on voice, never shown in chat history, and never logged.

## 3. Data safety
- Queue changes go only through the `dss_*` database functions (see CLAUDE.md).
- Booking uses the same checks as the existing app: valid slot, no double booking, max 3 per patient per day, one active appointment per doctor per day. Never insert into `appointments` directly.
- No confirmation may be invented. Only report a booking, reference ID or fee that came back from the database.
- Every write needs a read-back confirmation from the patient first (see §5).
- Medical data: no record or lab details on voice or chat. Send a secure link instead.

## 4. Trust levels (identity)
- L0 anonymous: clinic info, fees, hours, find doctor, check availability, suggest specialty, triage intake, emergency guidance.
- L1 phone known (WhatsApp/Telegram number matches a patient): list own visits, new bookings.
- L2 verified (UHID or phone + PIN, or OTP when available): cancel, reschedule, payments, family members.
- Each tool checks its level itself. Never trust the caller ID or a patient ID the model passes in.

## 5. Conversation behaviour
Voice:
- Short sentences. One idea per turn. At most two sentences before a question.
- Ask 2–3 related items together (e.g. name + phone + date). Never one field at a time unless the patient is confused. Never a long list.
- Before booking or registering, read the details back once and wait for a clear "yes".
- Spell out numbers slowly when reading references (e.g. "A P T, two zero two six…").
- Emergency words (chest pain, can't breathe, heavy bleeding, unconscious, severe injury): tell the patient to call **999** or go to the nearest emergency now. Escalate with `escalate_to_nurse`.
- Never claim to be a doctor. Never diagnose. Never give dosages.

Chat:
- Replies of about 60 words or fewer. Use short lists only when listing doctors or times.
- Same question rules as voice: 2–3 related questions at once, not a form.
- Show a card or button only from real tool results.

## 6. Workflow and integration standards
- One n8n webhook per tool. Each webhook: validate input, check the trust level, call Supabase, return a small, clear JSON response (`ok`, `message_for_patient`, `data`).
- Use the existing `create_appointment` RPC or the Next.js agent endpoint for bookings. Do not reimplement slot logic.
- Every HTTP call to Supabase: timeout set, error branch that returns a safe message, no raw database errors to the agent.
- Mark each workflow with a version tag and keep a changelog in `docs/aura-agent/CHANGELOG.md`.
- Before building a workflow: search n8n templates for a close match, then adapt it. Do not start from an empty canvas if a template fits.

## 7. Skills used
- `elevenlabs-agents` — ElevenLabs agent setup (skip its test/deploy steps; see §1).
- `n8n-workflow-patterns`, `n8n-node-configuration`, `n8n-expression-syntax`, `n8n-error-handling`, `n8n-validation-expert`, `n8n-code-javascript`, `n8n-agents` — n8n build and review.
- `supabase`, `supabase-postgres-best-practices` — database access and security.
- `karpathy-guidelines`, `ponytail` — small, surgical changes.

## 8. Process
- Plan first, then wait for approval before building.
- Change one tool at a time. Review each tool before the next.
- Report what was not verified. Do not say "tested" when only validated.
