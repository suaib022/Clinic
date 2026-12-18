import { requireRole } from '@/lib/auth/requireRole';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { monthRange, dhisPayload } from '@/lib/ipd/reporting';

export async function GET(request:Request) {
  await requireRole(['admin']);
  const params=new URL(request.url).searchParams;
  const month=params.get('month')||'';
  const range=monthRange(month);
  if(!range) return Response.json({error:'Choose a valid month.'},{status:400});
  const count=(table:string,column:string)=>supabaseAdmin.from(table)
    .select('id',{count:'exact',head:true}).gte(column,range.from).lt(column,range.until);
  const results=await Promise.all([count('admissions','admitted_at'),count('admissions','discharged_at'),count('emergency_cases','arrived_at')]);
  if(results.some(r=>r.error||r.count===null)) return Response.json({error:'Report unavailable.'},{status:503});
  const counts={admissions:results[0].count!,discharges:results[1].count!,emergency:results[2].count!};
  const dhis=params.get('format')==='dhis2';
  const payload=dhis?dhisPayload(month,counts,process.env):{month,timeZone:'Asia/Dhaka',...counts};
  if(!payload) return Response.json({error:'Configure the hospital’s DHIS2 organisation and three data element IDs first.'},{status:409});
  return Response.json(payload,{headers:{'Cache-Control':'private, no-store',
    'Content-Disposition':'attachment; filename="'+(dhis?'dhis2':'counts')+'-'+month+'.json"'}});
}
