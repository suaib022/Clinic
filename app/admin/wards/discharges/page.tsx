import { todayDhaka } from '@/lib/format';
import { requireRole } from '@/lib/auth/requireRole';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { AdminPage, EmptyState } from '@/components/admin/ui';
import { DISCHARGE_LABEL } from '@/lib/ipd/constants';

export default async function Discharges({ searchParams }: {searchParams: Promise<{page?:string}>}) {
  const {role}=await requireRole(['admin','doctor','compounder']);
  const page = Math.min(100000, Math.max(1, parseInt((await searchParams).page || '1',10) || 1));
  const {data,error,count} = await supabaseAdmin.from('admissions')
    .select('id,patient_name,discharged_at,status,ipd_stays(amount,estimated)', {count:'exact'})
    .not('discharged_at','is',null).order('discharged_at',{ascending:false}).order('id')
    .range((page-1)*25,page*25-1);
  if (error) throw new Error('Unable to load discharge history');
  return <AdminPage title="Discharges & bills" subtitle="Review a stay, check bed charges or print a discharge summary."
    actions={<a href="/admin/wards" className="btn admin-btn-ghost">Back to wards</a>}>
    {role==='admin'&&<section className="admin-card p-3 mb-3">
      <h2 className="h6">Monthly totals · Dhaka time</h2>
      <p className="small">Admissions, closed stays and emergency arrivals. Downloads contain aggregate counts only.</p>
      <form method="get" action="/api/reports/monthly" className="d-flex flex-wrap gap-2 align-items-end">
        <label>Month<input className="admin-select d-block" name="month" type="month" required defaultValue={todayDhaka().slice(0,7)}/></label>
        <button className="btn admin-btn-ghost" type="submit" name="format" value="counts">Download counts</button>
        {process.env.DHIS2_ORG_UNIT&&<button type="submit" className="btn admin-btn-ghost" name="format" value="dhis2">Download DHIS2 JSON</button>}
      </form>
    </section>}
    <section className="admin-card table-responsive">
      {data.length ? <table className="table admin-table align-middle">
        <thead><tr><th>Patient</th><th>Discharged · Dhaka</th><th>Outcome</th><th>Bed charges</th><th>Summary</th></tr></thead>
        <tbody>{data.map(a=><tr key={a.id}><td>{a.patient_name}</td>
          <td>{new Date(a.discharged_at).toLocaleString('en-GB',{dateStyle:'medium', timeStyle:'short',timeZone:'Asia/Dhaka'})}</td>
          <td>{DISCHARGE_LABEL[a.status]}</td><td>{a.ipd_stays.length ?
            '৳ '+(a.ipd_stays.reduce((sum,s)=>sum+Math.round(Number(s.amount)*100),0)/100).toLocaleString('en-IN') : 'Unavailable'}
            {a.ipd_stays.some(s=>s.estimated) && ' · Review'}</td>
          <td><a href={'/admin/wards/discharges/'+a.id}>View & print</a>{role==='admin'&&<> · <a download={'encounter-'+a.id+'.json'} href={'/api/fhir/Encounter/'+a.id}>FHIR</a></>}</td></tr>)}</tbody>
      </table> : <EmptyState title="No discharges on this page" icon="bi-receipt" />}
      <nav className="p-3 d-flex gap-3" aria-label="Discharge history">
        {page>1 && <a href={'?page='+(page-1)}>Previous</a>}<span>{count} records</span>
        {(count??0)>page*25 && <a href={'?page='+(page+1)}>Next</a>}
      </nav>
    </section>
  </AdminPage>;
}
