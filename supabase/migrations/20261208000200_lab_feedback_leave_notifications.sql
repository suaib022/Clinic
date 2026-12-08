-- Lab told of new tests; compounder told when a report is ready; doctor told of feedback and leave decisions.

create or replace function public.notify_lab_order()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_test text; v_patient text; v_doctor uuid; s record;
begin
  select name into v_test from lab_test_types where id = new.test_type_id;
  select full_name into v_patient from patients where id = new.patient_id;
  if tg_op = 'INSERT' then
    for s in select id from users where role::text in ('technician', 'lab_staff') and id is distinct from new.ordered_by loop
      perform _dss_notify(s.id, new.patient_id, new.appointment_id, new.ordering_doctor_id, 'lab_test_ordered', 'New lab test',
        format('%s was ordered for %s.', v_test, v_patient), '/lab/queue', 'lab_order:' || new.id);
    end loop;
  elsif new.status = 'report_ready' and old.status is distinct from 'report_ready' then
    v_doctor := coalesce(new.ordering_doctor_id, (select doctor_id from appointments where id = new.appointment_id));
    perform _dss_notify_compounders(v_doctor, null, 'lab_report_ready', 'Lab report ready',
      format('%s report for %s is ready.', v_test, v_patient), 'report_ready:' || new.id);
  end if;
  return new;
end $$;
drop trigger if exists trg_notify_lab_order on public.lab_orders;
create trigger trg_notify_lab_order after insert or update of status on public.lab_orders
  for each row execute function public.notify_lab_order();

-- No patient name: the doctor's feedback page does not show who wrote it.
create or replace function public.notify_doctor_feedback()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform _dss_notify(new.doctor_id, null, new.appointment_id, new.doctor_id, 'new_feedback', 'New patient feedback',
    format('A patient rated their visit%s %s out of 5.', coalesce(' on ' || to_char(new.visit_date, 'FMDD Mon YYYY'), ''), new.doctor_rating),
    '/doctor/feedback', 'feedback:' || new.id);
  return new;
end $$;
drop trigger if exists trg_notify_doctor_feedback on public.appointment_feedbacks;
create trigger trg_notify_doctor_feedback after insert on public.appointment_feedbacks
  for each row execute function public.notify_doctor_feedback();

create or replace function public.notify_leave_decision()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform _dss_notify(new.doctor_id, null, null, new.doctor_id, 'leave_' || new.status,
    'Leave request ' || new.status,
    format('Your %s on %s was %s.', case when new.type = 'partial_day' then 'break' else 'leave' end,
      to_char(new.start_date, 'FMDD Mon YYYY') || case when new.end_date <> new.start_date then ' to ' || to_char(new.end_date, 'FMDD Mon YYYY') else '' end,
      new.status),
    '/doctor/leave', 'leave:' || new.id || ':' || new.status);
  return new;
end $$;
drop trigger if exists trg_notify_leave_decision on public.doctor_leave_requests;
create trigger trg_notify_leave_decision after update of status on public.doctor_leave_requests
  for each row when (old.status = 'pending' and new.status in ('approved', 'rejected'))
  execute function public.notify_leave_decision();

revoke execute on function public.notify_lab_order(), public.notify_doctor_feedback(), public.notify_leave_decision() from public, anon, authenticated;
