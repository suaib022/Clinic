begin;
do $$
declare doc uuid; adm uuid; visit uuid; rx uuid; batch uuid; expired uuid;
begin
  select id into adm from public.users where role='admin' and is_active limit 1;
  select id into doc from public.users where role='doctor' and is_active limit 1;
  insert into public.appointments(patient_id,doctor_id,appointment_date,start_time,end_time,status,serial_no,scheduled_start,
    slot_minutes,visit_type,visit_source,payment_status,consult_started_at)
    values((select id from public.patients limit 1),doc,current_date+100,'11:00','11:10','in_consultation',999,
    now()+interval '100 days',10,'new','online','paid',now()) returning id into visit;
  begin
    perform public.clinic_issue_rx(adm,visit,123,'Test','Test',3);
    raise exception 'Wrong prescriber accepted';
  exception when others then if sqlerrm<>'RX_VISIT_CLOSED' then raise; end if; end;
  rx:=public.clinic_issue_rx(doc,visit,123,'Test','Test',3);
  insert into public.pharmacy_batches(brand_id,medicine,lot,expires,received,available,received_by) values
    (123,'Test','expired',current_date-1,10,10,adm) returning id into expired;
  insert into public.pharmacy_batches(brand_id,medicine,lot,expires,received,available,received_by) values
    (123,'Test','valid',current_date+10,10,10,adm) returning id into batch;
  begin
    perform public.clinic_dispense(adm,rx,expired);
    raise exception 'Expired stock accepted';
  exception when others then if sqlerrm<>'RX_STOCK' then raise; end if; end;
  perform public.clinic_dispense(adm,rx,batch);
  begin
    perform public.clinic_dispense(adm,rx,batch);
    raise exception 'Dispensed twice';
  exception when others then if sqlerrm<>'RX_UNAVAILABLE' then raise; end if; end;
  if (select available from public.pharmacy_batches where id=batch)<>7 then raise exception 'Incorrect quantity'; end if;
end $$;
rollback;
