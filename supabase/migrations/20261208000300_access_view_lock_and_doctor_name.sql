-- Names already carrying a title ("Prof. Dr. X") must not get a second "Dr.".
create or replace function public._doctor_name(p_name text)
returns text language sql immutable set search_path = public as $$
  select case when coalesce(p_name, '') ~* '\mdr\M' then p_name else 'Dr. ' || coalesce(p_name, '') end
$$;

do $m$
declare f text; d text;
begin
  foreach f in array array['notify_appointment_booked', 'notify_appointment_changed'] loop
    select pg_get_functiondef(oid) into d from pg_proc where proname = f and pronamespace = 'public'::regnamespace;
    d := replace(d, $a$regexp_replace(coalesce(full_name, ''), '^\s*dr\.?\s+', '', 'i') into v_doctor$a$, 'public._doctor_name(full_name) into v_doctor');
    execute replace(d, 'Dr. %s', '%s');
  end loop;

  select pg_get_functiondef(oid) into d from pg_proc where proname = '_access_label' and pronamespace = 'public'::regnamespace;
  execute replace(d, $a$'Dr. ' || regexp_replace(coalesce(u.full_name, ''), '^\s*dr\.?\s+', '', 'i')$a$, 'public._doctor_name(u.full_name)');

  -- Two near-simultaneous opens of one profile must share a row.
  select pg_get_functiondef(oid) into d from pg_proc where proname = 'start_patient_view' and pronamespace = 'public'::regnamespace;
  execute replace(d, 'perform flush_stale_access_views();',
    'perform pg_advisory_xact_lock(hashtext(auth.uid()::text || p_patient::text));
  perform flush_stale_access_views();');
end $m$;

update public.medical_records_access_log set accessor_label = public._access_label(accessed_by) where role = 'doctor';
