import { requireRole } from '@/lib/auth/requireRole';
import { AdminPage, EmptyState, StatCard } from '@/components/admin/ui';
import { todayDhaka } from '@/lib/format';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { catalogue } from '@/lib/pharmacy/catalogue';
import { dispense, prescribe, receive } from '@/lib/pharmacy/actions';

type Area='doctor'|'patient'|'admin';
const one=<T,>(v:T|T[])=>Array.isArray(v)?v[0]:v;
export default async function Pharmacy({area,q}:{area:Area;q:string}){
  const {user}=await requireRole([area]);
  const admin=area==='admin', doctor=area==='doctor', today=todayDhaka();
  const orders=supabaseAdmin.from('clinic_prescriptions')
    .select('id,issued_at,medicine,directions,units,brand_id,dispensed_at,patients(full_name,uhid),users!doctor_id(full_name),pharmacy_batches(lot)')
    .order('issued_at',{ascending:false}).limit(100);
  if(doctor) orders.eq('doctor_id',user.id);
  if(area==='patient'){
    const {data:family,error}=await supabaseAdmin.from('patients').select('id').eq('auth_user_id',user.id);
    if(error) throw new Error('Cannot verify patient records');
    orders.in('patient_id',family.map(p=>p.id));
  }
  const [{data:rx,error},{data:batches,error:stockError},{data:visit,error:visitError}]=await Promise.all([
    orders,
    admin?supabaseAdmin.from('pharmacy_batches').select('id,brand_id,medicine,lot,expires,available,received')
      .order('expires').limit(1000):{data:[],error:null},
    doctor?supabaseAdmin.from('appointments').select('id,patients(full_name,uhid)').eq('doctor_id',user.id)
      .eq('appointment_date',today).eq('status','in_consultation').maybeSingle():{data:null,error:null}
  ]);
  if(error||stockError||visitError) throw new Error('Could not load pharmacy data');
  const active=one(visit?.patients);
  const path=admin?'/admin/pharmacy':'/doctor/prescriptions';
  const search=(typeof q==='string'?q:'').trim().toLowerCase().slice(0,80);
  const options=(admin||visit)&&search.length>=2
    ?await catalogue().then(items=>items.filter(m=>m.name.toLowerCase().includes(search)).slice(0,20)).catch(()=>null):[];
  return <AdminPage title={admin?'Pharmacy':'Prescriptions'} subtitle={admin?'Receive stock by batch and dispense against a clinician’s order.':'Review medicines and instructions by consultation.'}
    actions={doctor?<a href="/doctor/chamber" className="btn admin-btn-ghost">Chamber desk</a>:null}>
    {admin&&<div className="admin-stat-grid">
      <StatCard label="In stock" value={batches.filter(b=>b.available>0&&b.expires>=today).length} hint="Unexpired batches" tone="green"/>
      <StatCard label="Low stock" value={batches.filter(b=>b.available<=10&&b.expires>=today).length} hint="10 units or fewer" tone="amber"/>
      <StatCard label="Expired" value={batches.filter(b=>b.expires<today&&b.available>0).length} hint="Excluded from dispensing" tone="red"/>
    </div>}
    {doctor&&!visit&&<section className="admin-card p-4 mb-3">Start a consultation in the chamber to issue a prescription.</section>}
    {(admin||visit)&&<section className="admin-card p-4 mb-3">
      <h2 className="h5">{admin?'Receive a batch':'Prescribe for '+active?.full_name+' · '+active?.uhid}</h2>
      <form method="get" action={path} className="d-flex gap-2 flex-wrap">
        <input className="admin-select flex-grow-1" type="search" name="q" placeholder="Search Oushodh by brand or generic" aria-label="Medicine" required minLength={2} maxLength={80} defaultValue={q}/>
        <button className="btn admin-btn-ghost">Search medicines</button>
      </form>
      {!options?<p role="alert">Catalogue unavailable. Try again later.</p>:options.length?
      <form action={admin?receive:prescribe} className="d-grid gap-3 mt-3">
        <label>Medicine · first 20 matches
          <select className="admin-select w-100" key={search} name="medicine" defaultValue="" required>
            <option value="" disabled>Verify the brand, strength, form and manufacturer</option>
            {options.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </label>
        {options.map(m=><input key={m.id} type="hidden" name={'snapshot_'+m.id} value={m.name}/>)}
        <div className="d-flex flex-wrap gap-3">
          {admin?<><label>Batch number<input className="admin-select d-block" name="lot" required maxLength={60}/></label>
            <label>Expiry date<input className="admin-select d-block" name="expires" type="date" min={today} required/></label></>:
            <><input type="hidden" name="visit" value={visit?.id}/>
              <label className="flex-grow-1">Directions including dose, route, frequency and duration
                <textarea className="admin-select w-100" name="directions" required maxLength={500}/></label></>}
          <label>Quantity in units<input className="admin-select d-block" type="number" min={1} max={admin?1000000:10000} required name="units"/></label>
        </div>
        {doctor&&<label><input type="checkbox" name="reviewed" required/> I verified the patient, medicine, directions and quantity.</label>}
        <div><button className="btn admin-btn-primary">{admin?'Receive batch':'Issue prescription'}</button></div>
      </form>:search.length>=2&&<p className="mt-3">No matching medicine.</p>}
    </section>}
    <section className="admin-card p-3 mb-3">
      <h2 className="h5">Recent prescriptions</h2>
      {!rx.length&&<EmptyState icon="bi-capsule" title="No prescriptions yet"/>}
      {rx.map(r=>{
        const patient=one(r.patients);
        const stock=batches.filter(b=>b.brand_id===r.brand_id&&b.expires>=today&&b.available>=r.units);
        return <article key={r.id} className="border-top py-3">
          <small>{new Date(r.issued_at).toLocaleString('en-GB',{timeZone:'Asia/Dhaka'})} · {one(r.users)?.full_name}</small>
          <h3 className="h6 mt-2">{patient?.full_name} · {patient?.uhid}</h3>
          <b>{r.medicine} × {r.units}</b><p style={{whiteSpace:'pre-wrap'}}>{r.directions}</p>
          {r.dispensed_at?<span className="text-success">Dispensed · {one(r.pharmacy_batches)?.lot}</span>:admin?
          stock.length?<form action={dispense} className="d-flex flex-wrap align-items-center gap-2">
            <input type="hidden" name="rx" value={r.id}/>
            <select className="admin-select" name="batch" required aria-label="Batch" defaultValue="">
              <option disabled value="">Select batch</option>
              {stock.map(b=><option key={b.id} value={b.id}>{b.lot} · expires {b.expires} · {b.available} available</option>)}
            </select>
            <label><input type="checkbox" required name="checked"/> Patient and order verified</label>
            <button className="btn admin-btn-primary">Dispense {r.units} units</button>
          </form>:<span className="text-muted">No single unexpired batch covers this quantity.</span>:'Awaiting dispensing'}
        </article>;
      })}
    </section>
    {admin&&<section className="admin-card p-3 table-responsive">
      <h2 className="h5">Inventory by expiry date</h2>
      <table className="table admin-table"><thead><tr><th>Medicine</th><th>Batch</th><th>Expires</th><th>Available / received</th></tr></thead>
      <tbody>{batches.map(b=><tr key={b.id}><td>{b.medicine}</td><td>{b.lot}</td><td>{b.expires}{b.expires<today?' · Expired':''}</td><td>{b.available} / {b.received}</td></tr>)}</tbody></table>
      {!batches.length&&<p>Search for a medicine above to receive the first batch.</p>}
    </section>}
  </AdminPage>;
}
