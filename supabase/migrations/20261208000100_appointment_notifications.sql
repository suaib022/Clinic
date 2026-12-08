-- Booking, status, lab-call and review notifications; seen/read times from the server clock.

alter table public.notifications add column if not exists seen_at timestamptz;

-- "Seen" = shown in an opened bell or list. "Read" = opened or marked read. Times are set here, not by the browser.
create or replace function public.stamp_notification_times()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.seen_at is not null then new.seen_at := coalesce(old.seen_at, now()); else new.seen_at := old.seen_at; end if;
  if new.read_at is not null then
    new.read_at := coalesce(old.read_at, now());
    new.seen_at := coalesce(new.seen_at, new.read_at);
  else new.read_at := old.read_at; end if;
  return new;
end $$;
drop trigger if exists trg_stamp_notification_times on public.notifications;
create trigger trg_stamp_notification_times before update of seen_at, read_at on public.notifications
  for each row execute function public.stamp_notification_times();

create or replace function public.notify_appointment_booked()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_doctor text; v_patient text; v_when text; c record;
begin
  if new.status in ('cancelled','completed','no_show') then return new; end if;
  select regexp_replace(coalesce(full_name, ''), '^\s*dr\.?\s+', '', 'i') into v_doctor from users where id = new.doctor_id;
  select full_name into v_patient from patients where id = new.patient_id;
  v_when := to_char(new.appointment_date, 'FMDD Mon YYYY') || coalesce(' at ' || to_char(new.start_time, 'FMHH12:MI AM'), '');

  perform _dss_notify_patient(new.id, 'booking_confirmed', 'Appointment booked',
    format('Your appointment with Dr. %s on %s is booked. Serial %s.', v_doctor, v_when, new.serial_no),
    '/patient/appointments', 'booked:' || new.id);
  perform _dss_notify(new.doctor_id, new.patient_id, new.id, new.doctor_id, 'new_booking', 'New appointment',
    format('%s booked %s. Serial %s.', v_patient, v_when, new.serial_no), '/doctor/appointments', 'booked:' || new.id);
  for c in select compounder_id from compounder_doctors where doctor_id = new.doctor_id
           and compounder_id is distinct from new.created_by_user_id loop
    perform _dss_notify(c.compounder_id, new.patient_id, new.id, new.doctor_id, 'new_booking', 'New appointment',
      format('%s booked Dr. %s on %s. Serial %s.', v_patient, v_doctor, v_when, new.serial_no),
      '/compounder/bookings', 'booked:' || new.id);
  end loop;
  return new;
end $$;
drop trigger if exists trg_notify_appointment_booked on public.appointments;
create trigger trg_notify_appointment_booked after insert on public.appointments
  for each row execute function public.notify_appointment_booked();

-- Keys match dss_queue_event_notify (check_in:, called:, no_show:) so a dss action never notifies twice.
create or replace function public.notify_appointment_changed()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_doctor text; v_when text;
begin
  select regexp_replace(coalesce(full_name, ''), '^\s*dr\.?\s+', '', 'i') into v_doctor from users where id = new.doctor_id;
  v_when := to_char(new.appointment_date, 'FMDD Mon YYYY') || coalesce(' at ' || to_char(new.start_time, 'FMHH12:MI AM'), '');

  if new.status is distinct from old.status then
    case new.status
      when 'checked_in' then
        if old.status = 'scheduled' then
          perform _dss_notify_patient(new.id, 'checked_in', 'You are checked in',
            format('Serial %s. We will tell you when your turn is near.', new.serial_no), null, 'check_in:' || new.id);
        end if;
      when 'in_consultation' then
        perform _dss_notify_patient(new.id, 'called', 'Please go in now',
          format('Serial %s: please go to Dr. %s now.', new.serial_no, v_doctor), null, 'called:' || new.id);
      when 'prescription_pending' then
        perform _dss_notify_patient(new.id, 'consultation_done', 'Consultation finished',
          'Your prescription is being prepared.', null, 'consult_done:' || new.id);
      when 'completed' then
        perform _dss_notify_patient(new.id, 'visit_completed', 'Visit completed',
          format('Your visit with Dr. %s is completed.', v_doctor), '/patient/appointments', 'completed:' || new.id);
        perform _dss_notify_patient(new.id, 'feedback_request', 'How was your experience?',
          format('Please review your visit with Dr. %s.', v_doctor),
          '/patient/appointments?review=' || new.id, 'review:' || new.id);
      when 'cancelled' then
        perform _dss_notify_patient(new.id, 'appointment_cancelled', 'Appointment cancelled',
          format('Your appointment with Dr. %s on %s was cancelled.', v_doctor, v_when), null, 'cancelled:' || new.id);
        if new.status_changed_by is distinct from new.doctor_id then
          perform _dss_notify(new.doctor_id, new.patient_id, new.id, new.doctor_id, 'appointment_cancelled', 'Appointment cancelled',
            format('Serial %s on %s was cancelled.', new.serial_no, v_when), '/doctor/appointments', 'cancelled:' || new.id);
        end if;
        perform _dss_notify_compounders(new.doctor_id, new.status_changed_by, 'appointment_cancelled', 'Appointment cancelled',
          format('Serial %s on %s was cancelled.', new.serial_no, v_when), 'cancelled:' || new.id);
      when 'no_show' then
        perform _dss_notify_patient(new.id, 'no_show', 'You were marked absent',
          format('Serial %s was marked absent. You can book a new visit.', new.serial_no), '/patient/appointments', 'no_show:' || new.id);
      when 'hold' then
        perform _dss_notify_patient(new.id, 'appointment_hold', 'Appointment on hold',
          format('Your appointment with Dr. %s is on hold.', v_doctor), null, 'hold:' || new.id || ':' || txid_current());
      when 'scheduled' then
        perform _dss_notify_patient(new.id, 'appointment_reopened', 'Appointment is active again',
          format('Your appointment with Dr. %s on %s is scheduled.', v_doctor, v_when), null, 'reopen:' || new.id || ':' || txid_current());
      else null;
    end case;
  elsif new.appointment_date is distinct from old.appointment_date or new.start_time is distinct from old.start_time then
    perform _dss_notify_patient(new.id, 'appointment_rescheduled', 'Appointment time changed',
      format('Your appointment with Dr. %s is now on %s.', v_doctor, v_when), null,
      'moved:' || new.id || ':' || new.appointment_date || ':' || coalesce(new.start_time::text, ''));
  end if;
  return new;
end $$;
drop trigger if exists trg_notify_appointment_changed on public.appointments;
create trigger trg_notify_appointment_changed after update on public.appointments
  for each row execute function public.notify_appointment_changed();

create or replace function public.notify_lab_call()
returns trigger language plpgsql security definer set search_path = public as $$
declare r record; v_text text;
begin
  select p.auth_user_id, p.full_name, u.full_name as owner_name, l.name as line_name into r
  from patients p left join users u on u.id = p.auth_user_id
  left join lab_lines l on l.id = new.line_id where p.id = new.patient_id;
  if r.auth_user_id is null then return new; end if;
  v_text := format('Please come in to %s now.', coalesce(r.line_name, 'the lab counter'));
  if lower(trim(coalesce(r.full_name, ''))) <> lower(trim(coalesce(r.owner_name, ''))) then
    v_text := format('For %s: %s', r.full_name, v_text);
  end if;
  perform _dss_notify(r.auth_user_id, new.patient_id, null, null, 'lab_called', 'The lab is calling you', v_text,
    '/patient/dashboard', 'lab_call:' || new.id || ':' || extract(epoch from new.called_at)::bigint);
  return new;
end $$;
drop trigger if exists trg_notify_lab_call on public.lab_queue_items;
create trigger trg_notify_lab_call after update of status on public.lab_queue_items
  for each row when (new.status = 'called' and old.status is distinct from 'called')
  execute function public.notify_lab_call();

-- Legacy notices (lab report ready, etc.) get the same "For <member>:" prefix.
create or replace function public.dss_mirror_patient_notification()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.notifications (user_id, patient_id, appointment_id, type, title, body, link, dedupe_key, created_at)
  select p.auth_user_id, new.patient_id, new.appointment_id, coalesce(new.type, 'info'), left(coalesce(new.title, 'Notice'), 120),
         left(case when lower(trim(coalesce(p.full_name, ''))) <> lower(trim(coalesce(u.full_name, '')))
                   then format('For %s: %s', p.full_name, coalesce(new.message, '')) else coalesce(new.message, '') end, 500),
         case when new.action_url like '/%' then new.action_url when new.type = 'lab_report_ready' then '/patient/records' end,
         'legacy:' || new.id, new.created_at
  from public.patients p left join public.users u on u.id = p.auth_user_id
  where p.id = new.patient_id and p.auth_user_id is not null
  on conflict (user_id, dedupe_key) do nothing;
  return new;
end $$;

revoke execute on function public.notify_appointment_booked(), public.notify_appointment_changed(), public.notify_lab_call(), public.log_record_upload() from public, anon, authenticated;

grant update (seen_at) on public.notifications to authenticated;
