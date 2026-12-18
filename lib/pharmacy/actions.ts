'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireRole } from '@/lib/auth/requireRole';
import { fail } from '@/lib/admin/fail';
import { todayDhaka } from '@/lib/format';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { catalogue } from './catalogue';

const stock='/admin/pharmacy', orders='/doctor/prescriptions';
const value=(f:FormData,k:string)=>String(f.get(k)||'').trim();
function success(path:string,message:string):never {
  for (const p of [stock,orders,'/patient/prescriptions']) revalidatePath(p);
  redirect(path+'?ok='+encodeURIComponent(message));
}
async function selected(f:FormData,path:string){
  const id=Number(f.get('medicine'));
  const list=await catalogue().catch(()=>[]);
  const item=list.find(m=>m.id===id);
  if(!item || item.name!==value(f,'snapshot_'+id)) fail(path,'Medicine changed or unavailable. Please search again.');
  return item;
}
export async function receive(f:FormData){
  const {user}=await requireRole(['admin']);
  const medicine=await selected(f,stock);
  const lot=value(f,'lot').toUpperCase(),expires=value(f,'expires'),units=Number(f.get('units'));
  if(!lot || lot.length>60 || expires<todayDhaka() || !/^\d{4}-\d\d-\d\d$/.test(expires) ||
    !Number.isInteger(units)||units<1||units>1000000) fail(stock,'Check batch, expiry date and quantity.');
  const {error}=await supabaseAdmin.from('pharmacy_batches').insert({brand_id:medicine.id,medicine:medicine.name,
    lot,expires,received:units,available:units,received_by:user.id});
  if(error) fail(stock,error.code==='23505'?'That batch has already been received.':'Could not receive stock.');
  success(stock,'Batch added');
}
export async function prescribe(f:FormData){
  const {user}=await requireRole(['doctor']);
  const medicine=await selected(f,orders);
  const directions=value(f,'directions'), units=Number(f.get('units'));
  if(!directions || directions.length>500 || !Number.isInteger(units)||units<1||units>10000 || !f.has('reviewed'))
    fail(orders,'Review the directions and quantity before issuing.');
  const {error}=await supabaseAdmin.rpc('clinic_issue_rx',{p_doctor:user.id,p_visit:value(f,'visit'),
    p_brand:medicine.id,p_name:medicine.name,p_directions:directions,p_units:units});
  if(error) fail(orders,error.code==='23505'?'Already issued for this visit.':'Could not issue. Check that this consultation is still open.');
  success(orders,'Prescription issued');
}
export async function dispense(f:FormData){
  const {user}=await requireRole(['admin']);
  if(!f.has('checked')) fail(stock,'Verify the patient and order before dispensing.');
  const {error}=await supabaseAdmin.rpc('clinic_dispense',{p_admin:user.id,p_rx:value(f,'rx'),p_batch:value(f,'batch')});
  if(error) fail(stock,'Order or stock changed. Check the order and available batches again.');
  success(stock,'Dispensed and inventory updated');
}
