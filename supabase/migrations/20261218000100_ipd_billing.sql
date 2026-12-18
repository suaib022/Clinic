-- One bed-day starts at admission and every 24 hours after that.
-- A transfer changes the rate for the next bed-day, never bills the same day twice.
create table public.ipd_stays (
  id bigint generated always as identity primary key,
  admission_id uuid not null references public.admissions(id) on delete cascade,
  ward_name text not null,
  bed_label text not null,
  daily_rate numeric(10,2) not null check (daily_rate >= 0),
  started_at timestamptz not null,
  ended_at timestamptz,
  estimated boolean not null default false,
  charged_days integer check (charged_days >= 0),
  amount numeric generated always as (daily_rate * charged_days) stored,
  check ((ended_at is null) = (charged_days is null)),
  check (ended_at >= started_at)
);
create unique index ipd_current_stay on public.ipd_stays(admission_id) where ended_at is null;
create index ipd_stay_history on public.ipd_stays(admission_id, started_at);
alter table public.ipd_stays enable row level security;
revoke all on public.ipd_stays from public, anon, authenticated;
grant select on public.ipd_stays to service_role;

-- Older admissions have no transfer history. Flag the assumption for staff review.
insert into public.ipd_stays(admission_id,ward_name,bed_label,daily_rate,started_at,estimated)
select a.id,w.name,b.label,b.daily_rate,a.admitted_at,true
from public.admissions a join public.beds b on b.id=a.bed_id join public.wards w on w.id=b.ward_id
where a.status='admitted';

create function public.ipd_record_stay() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  boundary timestamptz := new.admitted_at;
begin
  if tg_op='UPDATE' then
    if old.status <> 'admitted' or (new.status='admitted' and old.bed_id is not distinct from new.bed_id) then
      return new;
    end if;
    boundary := coalesce(new.discharged_at, now());
    update public.ipd_stays
      set ended_at=boundary,
          charged_days=greatest(0,ceil(extract(epoch from (boundary-new.admitted_at))/86400)
            - ceil(extract(epoch from (started_at-new.admitted_at))/86400))::int
      where admission_id=new.id and ended_at is null;
    if not found and old.bed_id is not null then raise exception 'IPD_STAY_MISSING'; end if;
    if new.status <> 'admitted' and boundary = new.admitted_at then
      update public.ipd_stays set charged_days=1 where id=(
        select max(id) from public.ipd_stays where admission_id=new.id
      );
    end if;
  end if;
  if new.status='admitted' and new.bed_id is not null then
    insert into public.ipd_stays(admission_id,ward_name,bed_label,daily_rate,started_at)
    select new.id,w.name,b.label,b.daily_rate,boundary
    from public.beds b join public.wards w on w.id=b.ward_id where b.id=new.bed_id;
    if not found then raise exception 'IPD_BED_NOT_FOUND'; end if;
  end if;
  return new;
end $$;
revoke all on function public.ipd_record_stay() from public, anon, authenticated;
create trigger ipd_record_stay after insert or update of bed_id,status on public.admissions
for each row execute function public.ipd_record_stay();

-- Reject an outdated emergency admission in the same transaction as the bed assignment.
create function public.ipd_guard_emergency() returns trigger language plpgsql set search_path='' as $$
begin
  if new.status='admitted' and new.admission_id is distinct from old.admission_id then
    if old.closed_at is not null or old.status not in ('waiting','in_treatment','observation') then
      raise exception 'IPD_CASE_CLOSED';
    end if;
    if old.patient_id is not null and not exists (
      select 1 from public.admissions where id=new.admission_id and patient_id=old.patient_id
    ) then raise exception 'IPD_CASE_MISMATCH'; end if;
  end if;
  return new;
end $$;
create trigger ipd_guard_emergency before update of admission_id on public.emergency_cases
for each row execute function public.ipd_guard_emergency();
notify pgrst, 'reload schema';
