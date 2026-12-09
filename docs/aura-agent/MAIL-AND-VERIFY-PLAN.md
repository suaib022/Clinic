# Aura: verification, registration with PIN, and patient emails

Status: **site code written (not committed, not deployed). n8n and ElevenLabs are NOT changed yet. Waiting for approval.**

## 1. What the site now does (this repo)
| Piece | File |
|---|---|
| Aura tool API (secret-protected) | `app/api/agent/[action]/route.ts`, `lib/agent/*` |
| Emails (4 kinds, site colours) | `lib/mail/templates.ts`, `lib/mail/notify.ts` |
| Pay link `/pay/<signed token>` starts the SSLCommerz payment and marks that appointment paid | `app/pay/[token]/route.ts`, `lib/payment/start.ts` |
| Mail on web booking, admin booking, admin reschedule, admin cancel | `app/api/appointments/route.ts`, `lib/admin/booking.ts`, `app/admin/appointments/actions.ts` |
| User's spoken words now shown in the chat | `components/chat/HealthcareChatWidget.tsx` |

Actions (all `POST /api/agent/<action>`, header `x-agent-secret`):
`find`, `verify`, `list`, `book`, `cancel`, `reschedule`. Validation errors come back as `{ok:false, message, field}` so Aura re-asks.
Stored data is never returned; verification needs 2 answers that are not the detail used to find the patient; 5 wrong tries per 15 min locks it; the PIN is never returned to the agent.

## 2. Setup you do (I will not enter secrets)
1. Netlify and `.env.local`: `AGENT_API_SECRET` (long random, 32+ chars), `MAIL_WEBHOOK_URL`, `MAIL_WEBHOOK_SECRET`. `NEXT_PUBLIC_APP_URL` must be the live site (pay links use it).
2. n8n: connect your Gmail account to a **Gmail node** credential.
3. ElevenLabs secrets: add `agent_api_secret` with the same value as `AGENT_API_SECRET`.

## 3. n8n changes (after approval; built and validated statically, no test runs)
- **New workflow "Send patient mail"**: Webhook (header auth `x-mail-secret`) -> Gmail node (To `{{$json.body.to}}`, Subject `{{$json.body.subject}}`, HTML `{{$json.body.html}}`) -> Respond 200. Gmail sends up to about 500 mails a day.
- **Aura tools workflow**: replace the Supabase nodes of `identify_patient`, `register_new_patient`, `book_appointment`, `list_appointments`, `cancel_appointment`, `reschedule_appointment` with one HTTP Request each to `https://<live site>/api/agent/<action>` with the secret header. Add the tool `verify_patient` (-> `verify`) and rename identify to `find_patient` (-> `find`). `get_fees`, `find_doctor`, `check_availability`, `submit_triage` stay as they are.

## 4. Tool inputs (ElevenLabs)
- `find_patient`: email?, phone?, uhid?
- `verify_patient`: patient_id, looked_up_by, name?, email?, phone?, uhid?, dob? (YYYY-MM-DD)
- `list_appointments`: patient_id, verified_token
- `book_appointment`: doctor_id, date, start_time (HH:MM) plus either patient_id + verified_token, or new_patient {full_name, phone, email, dob, gender}
- `cancel_appointment`: patient_id, verified_token, appointment_id
- `reschedule_appointment`: patient_id, verified_token, appointment_id, date, start_time (doctor cannot change)

## 5. Prompt rules to add (after approval)
- **Show exact values.** Write numbers as digits (10th, 100, 10:30 AM), emails exactly (name@gmail.com), UHID and appointment reference exactly as returned. When confirming, speak the email and IDs slowly, character by character, but write them in full in the text.
- **Validate:** if a tool returns `ok:false` with `field`, say the `message` kindly and ask only for that field again. Mobile must be 11 digits starting 01.
- **New patient:** ask name, date of birth, gender, mobile, email. Call `find_patient` with email and phone first. If one exists: say "I found a profile with that email or phone", do not say whose, then verify. Otherwise register inside `book_appointment` (`new_patient`). After booking say: "I have emailed your login PIN and the payment link to <email>." Only say it if `email_sent` is true; otherwise say the desk will help. Never read the PIN.
- **Existing patient:** ask for email, phone or UHID -> `find_patient` -> ask for **two details they have not told you** (name, email, phone, UHID, date of birth) -> `verify_patient`. Never read back a stored value or say which answer was wrong. Three failed rounds: stop and refer to the clinic desk.
- **Family:** several people can share an account; each has their own UHID, phone, email and date of birth, so identify the exact person.
- **Cancel / reschedule:** verify first -> `list_appointments` -> tell them what they have; if more than one, ask which -> confirm -> act. On reschedule the doctor stays the same because fees differ. After either, say the email was sent (only if `email_sent`).
- Update the procedures "Book an appointment", "Register new patient", "Cancel or reschedule appointment" to match, remove references to missing procedures.

## 6. Not verified
- No end-to-end run (needs your approval; each run uses n8n executions, an ElevenLabs session and sends real mail to the address given).
- Unit tests cover validation, tokens, identity matching and mail templates only. The database calls, Gmail send, pay link, and the paid-reschedule carry-over of the payment have not been run.
- Emails are not checked in real mail apps (Gmail, Outlook) yet.
- The agent still computes free times itself; the server rechecks the slot on every booking.
