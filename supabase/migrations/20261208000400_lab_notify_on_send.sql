-- The lab hears about a test only when the patient is sent to the line, not when the doctor orders it.
create or replace function public.notify_lab_order()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_tests text; v_patient text; v_doctor uuid; v_line uuid; v_line_name text; s record;
begin
  if tg_op <> 'UPDATE' then return new; end if;
  select full_name into v_patient from patients where id = new.patient_id;
  if new.status = 'queued' and old.status = 'ordered'
     and not exists (select 1 from users where id = auth.uid() and role::text in ('technician', 'lab_staff')) then
    select l.id, l.name into v_line, v_line_name
      from lab_test_types t join lab_lines l on l.id = t.line_id where t.id = new.test_type_id;
    select string_agg(t.name, ', ' order by t.name) into v_tests
      from lab_orders o join lab_test_types t on t.id = o.test_type_id where o.queue_item_id = new.queue_item_id;
    for s in select id from users where role::text in ('technician', 'lab_staff') loop
      perform _dss_notify(s.id, new.patient_id, new.appointment_id, new.ordering_doctor_id, 'lab_test_ordered', 'Patient sent to lab',
        format('%s is in the %s line for %s.', v_patient, v_line_name, v_tests), '/lab/queue?line=' || v_line, 'lab_sent:' || new.queue_item_id);
    end loop;
  elsif new.status = 'report_ready' and old.status is distinct from 'report_ready' then
    select name into v_tests from lab_test_types where id = new.test_type_id;
    v_doctor := coalesce(new.ordering_doctor_id, (select doctor_id from appointments where id = new.appointment_id));
    perform _dss_notify_compounders(v_doctor, null, 'lab_report_ready', 'Lab report ready',
      format('%s report for %s is ready.', v_tests, v_patient), 'report_ready:' || new.id);
  end if;
  return new;
end $$;
