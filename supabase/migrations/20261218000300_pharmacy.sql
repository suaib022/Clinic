-- Batch inventory, clinician-authored orders, and atomic dispensing. The server
-- verifies staff or patient identity. Browser roles have no direct table access.
create table public.pharmacy_batches (
  id uuid primary key default gen_random_uuid(),
  brand_id bigint not null,
  medicine text not null,
  lot text not null check (char_length(lot) between 1 and 60),
  expires date not null,
  received integer not null check (received between 1 and 1000000),
  available integer not null check (available between 0 and received),
  received_by uuid not null references public.users(id),
  created_at timestamptz not null default now(),
  unique(brand_id,lot)
);
create table public.clinic_prescriptions (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments(id) on delete restrict,
  doctor_id uuid not null references public.users(id),
  patient_id uuid not null references public.patients(id),
  brand_id bigint not null,
  medicine text not null,
  directions text not null check (char_length(directions) between 1 and 500),
  units integer not null check (units between 1 and 10000),
  issued_at timestamptz not null default now(),
  dispensed_at timestamptz,
  dispensed_by uuid references public.users(id),
  batch_id uuid references public.pharmacy_batches(id),
  unique(appointment_id,brand_id),
  check ((dispensed_at is null) = (batch_id is null) and (batch_id is null) = (dispensed_by is null))
);
create index clinic_rx_by_patient on public.clinic_prescriptions(patient_id,issued_at desc);
create index clinic_rx_by_doctor on public.clinic_prescriptions(doctor_id,issued_at desc);
alter table public.pharmacy_batches enable row level security;
alter table public.clinic_prescriptions enable row level security;
revoke all on public.pharmacy_batches,public.clinic_prescriptions from public, anon, authenticated;
grant select,insert on public.pharmacy_batches,public.clinic_prescriptions to service_role;

create function public.clinic_issue_rx(p_doctor uuid,p_visit uuid,p_brand bigint,p_name text,p_directions text,p_units integer)
returns uuid language plpgsql security definer set search_path='' as $$
declare patient uuid; rx uuid;
begin
  select a.patient_id into patient from public.appointments a join public.users u on u.id=a.doctor_id
    where a.id=p_visit and u.id=p_doctor and u.role='doctor' and u.is_active and a.status='in_consultation' for update of a;
  if patient is null then raise exception 'RX_VISIT_CLOSED'; end if;
  insert into public.clinic_prescriptions(appointment_id,doctor_id,patient_id,brand_id,medicine,directions,units)
    values(p_visit,p_doctor,patient,p_brand,p_name,p_directions,p_units) returning id into rx;
  return rx;
end $$;

create function public.clinic_dispense(p_admin uuid,p_rx uuid,p_batch uuid)
returns void language plpgsql security definer set search_path='' as $$
declare rx public.clinic_prescriptions%rowtype;
begin
  if not exists(select 1 from public.users where id=p_admin and role='admin' and is_active) then raise exception 'RX_ACCESS'; end if;
  select * into rx from public.clinic_prescriptions where id=p_rx and dispensed_at is null for update;
  if not found then raise exception 'RX_UNAVAILABLE'; end if;
  update public.pharmacy_batches set available=available-rx.units
    where id=p_batch and brand_id=rx.brand_id and available>=rx.units
      and expires >= (now() at time zone 'Asia/Dhaka')::date;
  if not found then raise exception 'RX_STOCK'; end if;
  update public.clinic_prescriptions set dispensed_at=now(),dispensed_by=p_admin,batch_id=p_batch where id=p_rx;
end $$;
revoke all on function public.clinic_issue_rx(uuid,uuid,bigint,text,text,integer),public.clinic_dispense(uuid,uuid,uuid) from public, anon, authenticated;
grant execute on function public.clinic_issue_rx(uuid,uuid,bigint,text,text,integer),public.clinic_dispense(uuid,uuid,uuid) to service_role;
notify pgrst,'reload schema';
