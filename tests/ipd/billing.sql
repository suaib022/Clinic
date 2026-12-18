begin;
do $$
declare a uuid; b uuid; adm uuid; er uuid; total numeric; days integer;
begin
  insert into public.wards(name) values ('Test '||gen_random_uuid()) returning id into a;
  insert into public.beds(ward_id,label,daily_rate) values(a,'B',2200) returning id into b;
  insert into public.beds(ward_id,label,daily_rate) values(a,'A',750.25) returning id into a;
  insert into public.emergency_cases(patient_name,complaint) values('Test patient','Test') returning id into er;
  adm:=public.ipd_admit(a,null,'Test patient',null,'emergency',null,null,er);
  begin
    perform public.ipd_admit(b,null,'Test patient',null,'emergency',null,null,er);
    raise exception 'Duplicate ER admission allowed';
  exception when others then if sqlerrm<>'IPD_CASE_CLOSED' then raise; end if; end;
  perform public.ipd_transfer(adm,b);
  perform public.ipd_discharge(adm,'discharged','Test');
  select sum(amount),sum(charged_days) into total,days from public.ipd_stays where admission_id=adm;
  if total is distinct from 2200 or days is distinct from 1 then raise exception 'Zero length stay'; end if;
  begin
    perform public.ipd_discharge(adm,'discharged','Test');
    raise exception 'Second discharge allowed';
  exception when others then if sqlerrm<>'IPD_NOT_ADMITTED' then raise; end if; end;
  insert into public.admissions(patient_name,bed_id,admitted_at) values('Test',a,now()-interval '49 hours') returning id into adm;
  update public.beds set daily_rate=500 where id=a;
  update public.admissions set bed_id=b where id=adm;
  perform public.ipd_discharge(adm,'discharged','Test');
  select sum(amount),sum(charged_days) into total,days from public.ipd_stays where admission_id=adm;
  if total is distinct from 2250.75 or days is distinct from 3 then raise exception 'Snapshot error'; end if;
  insert into public.admissions(patient_name,bed_id,admitted_at) values('Test',a,now()-interval '24 hours') returning id into adm;
  perform public.ipd_discharge(adm,'discharged','Test');
  select sum(amount) into total from public.ipd_stays where admission_id=adm;
  if total is distinct from 500 then raise exception '24h boundary'; end if;
  if has_table_privilege('anon','public.ipd_stays','SELECT') or has_table_privilege('authenticated','public.ipd_stays','SELECT')
    then raise exception 'Ledger permissions'; end if;
end $$;

rollback;
