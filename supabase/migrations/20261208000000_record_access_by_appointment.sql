-- Medical record access follows the appointment: staff get in only while a visit is open.

-- A visit left open for more than a day after its date no longer counts, or forgotten rows would grant access forever.
create or replace function public.visit_is_active(p_status text, p_date date)
returns boolean language sql stable set search_path = public as $$
  select p_status in ('scheduled','checked_in','in_consultation','prescription_pending','hold')
     and p_date >= (now() at time zone 'Asia/Dhaka')::date - 1
$$;

create or replace function public.doctor_active_patient(p_doctor uuid, p_patient uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from appointments a
    where a.doctor_id = p_doctor and a.patient_id = p_patient and visit_is_active(a.status, a.appointment_date))
$$;

create or replace function public.compounder_active_patient(p_compounder uuid, p_patient uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from appointments a
    join compounder_doctors cd on cd.doctor_id = a.doctor_id and cd.compounder_id = p_compounder
    where a.patient_id = p_patient and visit_is_active(a.status, a.appointment_date))
$$;

create or replace function public.can_add_records(p_patient uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select is_patient_owner(p_patient) or get_user_role() = 'admin'
      or doctor_active_patient(auth.uid(), p_patient)
      or compounder_active_patient(auth.uid(), p_patient)
$$;

-- Lab: an unreported test, or an active visit booked after the lab last said "all reports uploaded".
create table if not exists public.lab_access_closures (
  patient_id uuid primary key references public.patients(id) on delete cascade,
  closed_at timestamptz not null default now(),
  closed_by uuid references public.users(id) on delete set null
);
alter table public.lab_access_closures enable row level security;

create or replace function public.lab_upload_open(p_patient uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from lab_orders o where o.patient_id = p_patient and o.status in ('ordered','queued','collected'))
      or exists (select 1 from appointments a where a.patient_id = p_patient and visit_is_active(a.status, a.appointment_date)
           and a.created_at > coalesce((select c.closed_at from lab_access_closures c where c.patient_id = p_patient), '-infinity'))
$$;

-- medical_records: replace every earlier policy. Compounders and lab staff can never read.
do $$ declare p record; begin
  for p in select policyname from pg_policies where schemaname = 'public' and tablename = 'medical_records' loop
    execute format('drop policy %I on public.medical_records', p.policyname);
  end loop;
end $$;

create policy mr_select on public.medical_records for select to authenticated using (
  is_patient_owner(patient_id) or (select get_user_role()) = 'admin'
  or (is_deleted = false and doctor_active_patient((select auth.uid()), patient_id)));
create policy mr_insert on public.medical_records for insert to authenticated
  with check (uploaded_by = (select auth.uid()) and can_add_records(patient_id));
create policy mr_owner_update on public.medical_records for update to authenticated
  using (is_patient_owner(patient_id) and uploaded_by = (select auth.uid()))
  with check (is_patient_owner(patient_id) and uploaded_by = (select auth.uid()));
create policy mr_admin_all on public.medical_records for all to authenticated
  using ((select get_user_role()) = 'admin') with check ((select get_user_role()) = 'admin');

-- Data extracted from reports follows the same rule.
do $$ declare t text; begin
  foreach t in array array['clinical_notes','lab_results','report_insights','record_extractions','rx_medications'] loop
    execute format('drop policy if exists "Extracted data read access" on public.%I', t);
    execute format($f$create policy "Extracted data read access" on public.%I for select to authenticated using (
      is_patient_owner(patient_id) or (select get_user_role()) = 'admin'
      or doctor_active_patient((select auth.uid()), patient_id))$f$, t);
  end loop;
end $$;

-- Files: readable only when the caller can read the record row (RLS applies inside the subquery).
drop policy if exists "Doctors can read files" on storage.objects;
drop policy if exists "Doctors can upload files" on storage.objects;
drop policy if exists "Patients can read files" on storage.objects;
drop policy if exists "Patients can upload files" on storage.objects;
create policy medical_files_read on storage.objects for select to authenticated using (
  bucket_id = 'medical_documents'
  and exists (select 1 from public.medical_records m where m.file_path = storage.objects.name));
create policy medical_files_upload on storage.objects for insert to authenticated with check (
  bucket_id = 'medical_documents'
  and case when (storage.foldername(name))[1] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
           then public.can_add_records(((storage.foldername(name))[1])::uuid) else false end);

-- Access log -------------------------------------------------------------
alter table public.medical_records_access_log
  add column if not exists access_type text not null default 'other',
  add column if not exists accessor_label text,
  add column if not exists details jsonb not null default '{}'::jsonb,
  add column if not exists ended_at timestamptz,
  add column if not exists last_seen_at timestamptz;
update public.medical_records_access_log set ended_at = created_at where ended_at is null;
create index if not exists access_log_patient_idx on public.medical_records_access_log (patient_id, created_at desc);
create index if not exists access_log_open_idx on public.medical_records_access_log (last_seen_at) where ended_at is null;

-- Doctors are named; compounders and lab staff are shown by role only.
create or replace function public._access_label(p_user uuid)
returns text language sql stable security definer set search_path = public as $$
  select case u.role::text
    when 'doctor' then 'Dr. ' || regexp_replace(coalesce(u.full_name, ''), '^\s*dr\.?\s+', '', 'i')
    when 'compounder' then 'Compounder'
    when 'technician' then 'Lab staff'
    when 'lab_staff' then 'Lab staff'
    when 'admin' then 'Clinic admin'
  end from users u where u.id = p_user
$$;

update public.medical_records_access_log set accessor_label = public._access_label(accessed_by)
 where accessor_label is null;

create or replace function public._access_notify(p_log uuid)
returns void language plpgsql security definer set search_path = public as $$
declare r record; v_title text; v_text text; v_secs int;
begin
  select l.*, p.auth_user_id, p.full_name, u.full_name as owner_name into r
  from medical_records_access_log l join patients p on p.id = l.patient_id
  left join users u on u.id = p.auth_user_id where l.id = p_log;
  if r.auth_user_id is null or r.auth_user_id = r.accessed_by then return; end if;
  if r.access_type = 'profile_view' then
    v_secs := greatest(0, extract(epoch from r.ended_at - r.created_at))::int;
    v_title := 'Your profile was viewed';
    v_text := format('%s viewed your profile on %s (%s).', r.accessor_label,
      to_char(r.created_at at time zone 'Asia/Dhaka', 'FMDD Mon YYYY, FMHH12:MI AM'),
      case when v_secs < 60 then v_secs || ' sec' else round(v_secs / 60.0) || ' min' end);
  elsif r.access_type = 'report_upload' then
    v_title := 'A document was added to your vault';
    v_text := format('%s uploaded a %s on %s.', r.accessor_label,
      lower(replace(coalesce(r.details ->> 'record_type', 'document'), '_', ' ')),
      to_char(r.created_at at time zone 'Asia/Dhaka', 'FMDD Mon YYYY, FMHH12:MI AM'));
  else
    v_title := 'Your records were accessed';
    v_text := format('%s: %s on %s.', r.accessor_label, r.action,
      to_char(r.created_at at time zone 'Asia/Dhaka', 'FMDD Mon YYYY, FMHH12:MI AM'));
  end if;
  if lower(trim(coalesce(r.full_name, ''))) <> lower(trim(coalesce(r.owner_name, ''))) then
    v_text := format('For %s: %s', r.full_name, v_text);
  end if;
  perform _dss_notify(r.auth_user_id, r.patient_id, null, null, 'record_access', v_title, v_text,
    '/patient/access-log?entry=' || r.id, 'access:' || r.id);
end $$;

create or replace function public._access_close(p_log uuid, p_at timestamptz)
returns void language plpgsql security definer set search_path = public as $$
begin
  update medical_records_access_log set ended_at = p_at, last_seen_at = p_at where id = p_log and ended_at is null;
  if found then perform _access_notify(p_log); end if;
end $$;

-- A view whose "left the page" signal never arrived (closed laptop, lost network) is closed here.
create or replace function public.flush_stale_access_views()
returns void language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in select id, coalesce(last_seen_at, created_at) as at from medical_records_access_log
           where ended_at is null and coalesce(last_seen_at, created_at) < now() - interval '3 minutes'
           for update skip locked loop
    perform _access_close(r.id, r.at);
  end loop;
end $$;

create or replace function public.start_patient_view(p_patient uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_label text := _access_label(auth.uid()); v_id uuid;
begin
  if v_label is null or not exists (select 1 from patients where id = p_patient) then return null; end if;
  perform flush_stale_access_views();
  -- A reload or a quick return continues the same visit.
  select id into v_id from medical_records_access_log
   where patient_id = p_patient and accessed_by = auth.uid() and access_type = 'profile_view'
     and (ended_at is null or ended_at > now() - interval '30 seconds')
   order by created_at desc limit 1;
  if v_id is not null then
    update medical_records_access_log set ended_at = null, last_seen_at = now() where id = v_id;
    return v_id;
  end if;
  insert into medical_records_access_log (patient_id, accessed_by, role, action, access_type, accessor_label, last_seen_at)
  select p_patient, u.id, u.role::text, 'Viewed patient profile', 'profile_view', v_label, now()
  from users u where u.id = auth.uid()
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.ping_patient_view(p_log uuid)
returns void language sql security definer set search_path = public as $$
  update medical_records_access_log set last_seen_at = now()
   where id = p_log and accessed_by = auth.uid() and ended_at is null
$$;

create or replace function public.end_patient_view(p_log uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from medical_records_access_log where id = p_log and accessed_by = auth.uid()) then
    perform _access_close(p_log, now());
  end if;
end $$;

create or replace function public.log_patient_access(p_patient_id uuid, p_action text)
returns void language plpgsql security definer set search_path = public as $$
declare v_label text := _access_label(auth.uid()); v_id uuid;
begin
  -- Patients acting on their own vault are not an "access".
  if v_label is null then return; end if;
  insert into medical_records_access_log (patient_id, accessed_by, role, action, accessor_label, ended_at)
  select p_patient_id, u.id, u.role::text, left(p_action, 200), v_label, now() from users u where u.id = auth.uid()
  returning id into v_id;
  perform _access_notify(v_id);
end $$;

-- Every staff upload is logged individually, whichever screen or server action made it.
create or replace function public.log_record_upload()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_label text := _access_label(new.uploaded_by); v_id uuid;
begin
  if v_label is null then return new; end if;
  insert into medical_records_access_log (patient_id, accessed_by, role, action, access_type, accessor_label, details, ended_at)
  select new.patient_id, u.id, u.role::text, 'Uploaded ' || replace(new.record_type::text, '_', ' '), 'report_upload', v_label,
         jsonb_build_object('record_id', new.id, 'record_type', new.record_type, 'title', new.title,
                            'appointment_id', new.appointment_id), now()
  from users u where u.id = new.uploaded_by
  returning id into v_id;
  perform _access_notify(v_id);
  return new;
end $$;
drop trigger if exists trg_log_record_upload on public.medical_records;
create trigger trg_log_record_upload after insert on public.medical_records
  for each row execute function public.log_record_upload();

revoke execute on function public._access_label(uuid), public._access_notify(uuid), public._access_close(uuid, timestamptz)
  from public, anon, authenticated;
revoke execute on function public.flush_stale_access_views(), public.start_patient_view(uuid), public.ping_patient_view(uuid),
  public.end_patient_view(uuid), public.lab_upload_open(uuid) from public, anon;
grant execute on function public.flush_stale_access_views(), public.start_patient_view(uuid), public.ping_patient_view(uuid),
  public.end_patient_view(uuid) to authenticated;
grant execute on function public.lab_upload_open(uuid) to authenticated, service_role;
