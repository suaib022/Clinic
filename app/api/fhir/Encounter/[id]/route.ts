import { requireRole } from '@/lib/auth/requireRole';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { encounter } from '@/lib/ipd/reporting';

// Minimal inpatient timing resource. Keep patient identifiers and notes out of this export.
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}) {
  await requireRole(['admin']);
  const {id}=await params;
  const headers={'Content-Type':'application/fhir+json','Cache-Control':'private, no-store'};
  const failure=(status:number,code:string)=>Response.json({
    resourceType:'OperationOutcome',issue:[{severity:'error',code}],
  },{status,headers});
  if(!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id)) return failure(400,'invalid');
  const {data,error}=await supabaseAdmin.from('admissions').select('id,admitted_at,discharged_at').eq('id',id).maybeSingle();
  if(error) return failure(503,'transient');
  if(!data) return failure(404,'not-found');
  return Response.json(encounter(data),{headers});
}
