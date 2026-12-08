# Aura Agent — Build Plan (for review, not started)

Status: **waiting for approval.** No ElevenLabs or n8n changes made yet. Skills installed. Rules in `docs/aura-agent/RULES.md`.

## A. Decisions needed from you
1. **n8n instance:** the clinic webhooks are currently on `ahmed109206.app.n8n.cloud` (test URL). Use that instance, or a new one? Please confirm it is your own production instance.
2. **Supabase:** confirm the project URL. You add the service-role key and DB password as **n8n credentials** yourself (I will not enter them).
3. **Booking route:** (recommended) n8n calls a new Next.js endpoint `/api/agent/*`, protected by a shared secret, which reuses the existing booking checks. Alternative: n8n calls Supabase directly (more logic to copy, more risk).
4. **New patient PIN delivery:** the project has no SMS sender. Options: (a) SMS via a gateway you pick, (b) patient collects PIN at the desk, (c) OTP to phone instead of a PIN. Pick one before building registration.
5. **Language:** English only, or also Bangla?
6. **Who is the agent for:** the existing "Healthcare Agent" (`agent_0801m3…`, owner ashrrr0011) will be updated — OK?

## B. Architecture
```
Patient (voice / chat / WhatsApp / Telegram / phone later)
  → ElevenLabs agent "Healthcare Agent"
      → webhook tool (secret header from ElevenLabs secrets)
          → n8n webhook (one per tool)
              → Supabase (REST / RPC, credential in n8n)
              → Next.js /api/agent/* (for booking, decision 3)
          ← small JSON reply the agent speaks
```

## C. Tools (phase 1: non-login + booking)
| Tool | Trust | Backed by |
|---|---|---|
| `get_clinic_info` (FAQ, services, hours) | L0 | knowledge base text + `clinic_info` table (new, small) |
| `get_fees` | L0 | `doctors.consultation_fee`, department fees |
| `find_doctor` (by specialty or name) | L0 | `doctors`, `doctor_specialities`, `specialities` |
| `check_availability` (doctor, date) | L0 | `doctor_schedules`, `doctor_leave_requests`, `appointments` (same logic as `lib/slots.ts`) |
| `suggest_specialty` (symptoms) | L0 | rules table, no write, returns options + "see a doctor" advice |
| `submit_triage` (symptoms, severity, duration) | L0 | `triage_intakes` (real rows only, no mock data) |
| `escalate_to_nurse` | L0 | `triage_intakes` urgent flag + notification |
| `identify_patient` (UHID or phone + PIN) | L1/L2 | `patients`, Supabase auth password check |
| `list_my_patients` (family on account) | L2 | `patients` by account |
| `book_appointment` (check + read-back + create) | L1 existing / L0 new | `create_appointment` RPC or `/api/agent/book` |
| `register_new_patient` (only inside booking) | L0 | `patients` + auth user, rollback on failure |

Phase 2 (after phase 1 is reviewed): `list_my_appointments`, `cancel_appointment`, `my_queue_status`, `pay_link`, feedback. Phase 3: staff voice commands, outbound reminders.

## D. Booking flow (voice and chat)
1. Patient asks to book. Agent asks for specialty or doctor plus preferred date, in one question.
2. Agent checks identity: "Do you have a UHID or the mobile number on file?" (2–3 items together).
   - **Registered:** verify UHID or phone + PIN → list patients on the account → "Is this for Rahim or Ayesha?"
   - **Not registered:** collect name, date of birth, gender, phone in 2–3 groups → register → book.
3. Check availability, offer 2–3 times, patient picks one.
4. Read back: doctor, date, time, patient name. Wait for "yes".
5. Book, then speak the real reference and serial from the database.
6. Chat shows a card from the real result.

## E. Voice and chat behaviour (agent prompt)
- Voice: short, one idea per turn, max two sentences before a question, grouped questions, clear slow read-back.
- Chat: about 60 words per reply, grouped questions, real cards only.
- Both: emergency rule → "call 999 now", no diagnosis, no dosages, no record details.
- Keep `end_call` and `language_detection`. Set a first message. Turn on login/auth check so random callers can't use the agent ID freely (decision 6).

## F. n8n build
- Start by searching n8n templates for "webhook + Supabase" and "AI tool webhook". Adapt the closest one.
- One workflow per tool, named `aura/<tool>`, with an error branch and a timeout on every HTTP node.
- Build with the MCP tools (create/update), **without executing**. Validate with `validate_workflow` and `validate_node_config`.
- Keep a changelog in `docs/aura-agent/CHANGELOG.md`.

## G. Verification without spending credits
- Static: schema match between ElevenLabs tool params and n8n webhook inputs, JSON validity, node config validation.
- Code review of each Next.js endpoint and any new SQL, with unit tests for booking rules (`npm run test:dss`-style, no paid calls).
- **Not verified until** you approve one live test run of each tool. That is the only step that spends n8n executions, and I will ask first.

## H. Order of work (after approval)
1. Confirm decisions A1–A6.
2. Add the clinic info and fees tables (Supabase migration, you approve the apply).
3. Build the L0 n8n tools (7 workflows), review each one.
4. Update the agent prompt, tool list, and voice/chat settings (one config change, your approval).
5. Build booking (Next.js endpoint + n8n workflow), review.
6. Review the whole set against RULES.md, then report what is unverified.

## I. Risks
- The agent config and tool URLs point at a test n8n host right now; this must change before any real patient uses it.
- Anyone can start a session on the agent while auth is off.
- A plain-text tent-rental API key sits in ElevenLabs tool headers on the same account; rotate it.
- PIN delivery for new patients is undecided (A4).
