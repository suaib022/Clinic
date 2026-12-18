import { notFound } from 'next/navigation';
import { requireRole } from '@/lib/auth/requireRole';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { AdminPage } from '@/components/admin/ui';
import Summary from './Summary';

export default async function Discharge({params}:{params:Promise<{id:string}>}) {
  await requireRole(['admin','doctor','compounder']);
  const {id}=await params;
  if (!/^[a-f0-9-]{36}$/i.test(id)) notFound();
  const {data,error}=await supabaseAdmin.from('admissions')
    .select('id,patient_name,status,admitted_at,discharged_at,reason,discharge_note,patients(uhid),doctor:users!attending_doctor_id(full_name),ipd_stays(id,ward_name,bed_label,started_at,charged_days,daily_rate,amount,estimated)')
    .eq('id',id).not('discharged_at','is',null).order('id',{referencedTable:'ipd_stays'}).maybeSingle();
  if (error) throw new Error('Could not load the summary');
  if (!data) notFound();
  const one = <T,>(value:T|T[]) => Array.isArray(value) ? value[0] : value;
  return <AdminPage title="Discharge summary">
    <Summary record={{...data,uhid:one(data.patients)?.uhid,doctor:one(data.doctor)?.full_name}} />
  </AdminPage>;
}
