# Oushodh Clinic: setting up a hospital

Oushodh Clinic has two parts:

1. **The server**: this Next.js app plus a PostgreSQL database (Supabase). One server per hospital (or one per hospital group).
2. **The desktop app** (`desktop/`): a Windows program staff install on every PC. It connects to the server once and keeps the session, prints, works with the microphone, and reconnects by itself after a network or power cut. Any modern browser (phone, tablet, PC) also works.

## Option A: Oushodh Cloud (recommended, nothing to install on servers)

1. Create a Supabase project (free tier is enough for a pilot) at https://supabase.com.
2. Apply the database: `npx supabase link --project-ref <ref>` then `npx supabase db push` (all files in `supabase/migrations/`).
3. Deploy this repository to Vercel (or Netlify) and set the variables from `.env.example`:
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_APP_URL`, `JWT_SECRET`, `EXTRACTION_CRON_SECRET`,
   and optionally `OPENROUTER_API_KEY`, `ELEVENLABS_API_KEY`, `NEXT_PUBLIC_ELEVENLABS_AGENT_ID`, `SSLCOMMERZ_*`.
4. White label: set `NEXT_PUBLIC_HOSPITAL_NAME` (and `NEXT_PUBLIC_HOSPITAL_NAME_BN`) to show the hospital's own name on every screen and slip.
5. In Supabase, Authentication > URL configuration: set the Site URL to the public address.
6. Give staff the address. They install the desktop app and type it once.

## Option B: On-premise (data never leaves the hospital)

Needs one PC or server on the hospital network with Docker Desktop (Windows) or Docker (Linux), 8 GB RAM, 50 GB disk.

```bash
git clone <this repository> && cd Clinic
npm ci
npx supabase start              # local PostgreSQL, Auth and Storage; applies every migration
# copy the printed API URL, anon key and service_role key into .env.local (see .env.example)
npm run build && npm run start  # serves the app on port 3000
```

Staff connect the desktop app to `http://<server-ip>:3000`. Open port 3000 on the server firewall for the local network only.
Back up the database daily: `npx supabase db dump -f backup.sql` (schedule it with Windows Task Scheduler or cron).

## First day in a new hospital

1. Sign in as admin (create the first admin in Supabase: Authentication > Add user, then set `users.role = 'admin'`).
2. **Departments** and **Doctors**: add doctors, schedules and fees. **Staff accounts**: add compounders and lab staff (they must change the temporary password at first sign-in).
3. **Wards & Beds**: press *Create starter layout* (6 wards, 50 beds) and rename, or add wards one by one.
4. **Lab Settings**: lab lines and opening hours. **Queue Settings**: choose the wait-time engine.
5. Train each role for about an hour on its own screens. Start booking.

## Building the desktop installer

```bash
cd desktop
npm install
npm run dist      # -> dist/Oushodh-Clinic-Setup-<version>.exe
```
The demo server address offered on the first screen is `DEMO_SERVER` in `desktop/app/main.js`.
Code-signing is optional; without it Windows SmartScreen shows "More info > Run anyway" the first time.

## Demo data (never on a real hospital database)

```bash
DSS_DEV_SEED=1 DSS_TEST_PASSWORD=<password> npx tsx scripts/dss/seed-dev.ts
DSS_DEV_SEED=1 npx tsx scripts/dss/demo-day.ts
docker exec -i supabase_db_Clinic psql -U postgres < scripts/ipd/demo-ipd.sql
```

## The public demo hospital

- Address: https://oushodh-clinic.vercel.app (Vercel project `oushodh-clinic`, Supabase project `oushodh-clinic`).
- Vercel settings: `NEXT_PUBLIC_DEMO_MODE=1` turns on the "Demo hospital" note and fills in the demo login when a role is chosen;
  `NEXT_PUBLIC_DEMO_DOCTOR` and `NEXT_PUBLIC_DEMO_COMPOUNDER` name the demo accounts. Never set `NEXT_PUBLIC_DEMO_MODE` on a real hospital's server.
- Demo data comes from `scripts/demo/demo-cloud.sql`; the function `public.demo_reset_day()` rebuilds today's clinic, wards and emergency cases,
  and pg_cron runs it every day at 05:00 Dhaka time (job `oushodh-demo-reset`).
- Run `scripts/demo/fictional-profiles.sql` only on the designated hosted demo after seeding. It installs five intentionally public logins. The demo is disposable. Never enter identifiable patient data.
- Public signup is disabled in the demo UI. For a separate hospital enable Auth email confirmation, allow the exact `/auth/confirm` URL on the hospital origin, and test with a controlled inbox in the browser that requested the link.

## Upgrade checklist

Provision and test a named administrator with a unique password before upgrading. Migration 20261218000200 invalidates every remaining copy of the historical shared password and ends those sessions. Reissue affected credentials. Keep the historical imported directory and public demo scripts out of real hospital onboarding. Review permissions and remove seed records before connecting staff.

## Bed charges and pharmacy

Each started 24-hour period is billed at the bed rate at the start of that period. A transfer changes the next period's rate. Pre-migration stays are flagged for review. Confirm this policy with the hospital before collecting money. The printable discharge statement only covers bed charges. It does not record collection.

Doctors prescribe during a live consultation. Before deployment, run `node scripts/import-catalogue.mjs path/to/oushodh/site/data/index.json` with an authorized copy of the Oushodh index. The server reads the generated private snapshot. Refresh it and redeploy when the catalogue changes. No patient information or search terms go to the public site. A clinician must verify the product, directions, and quantity. Admin staff receive lots and record single-batch dispensing. Patients see their linked records under Prescriptions. Test in an isolated seeded database with the transaction scripts in `tests/ipd`. The workflows require clinical, pharmacy and security review before real use.

## Admin exports

Open Wards & Beds → Discharges & bills to download monthly totals or a minimal inpatient Encounter with dates and status. Restrict downloaded files to authorized staff. The Encounter omits the patient name, medical history and patient identifier. It still includes the admission ID and precise dates.

For DHIS2, configure DHIS2_ORG_UNIT, DHIS2_ADMISSIONS, DHIS2_DISCHARGES and DHIS2_ER_ARRIVALS with the receiving organisation's confirmed identifiers. Discharges count all closed stays by discharge timestamp, including deaths and referrals. Validate the definitions with the receiving team before uploading. This app does not send any records to external health systems.
