import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireRole } from '@/lib/auth/requireRole';

// CSV export for admins. Dates are validated; only the requested columns are exported.
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const csv = (rows: (string | number | null | undefined)[][]) =>
  rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');

function file(name: string, text: string) {
  return new NextResponse(text, {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${name}"` },
  });
}

export async function GET(req: NextRequest) {
  await requireRole(['admin']);
  const type = req.nextUrl.searchParams.get('type');
  const from = req.nextUrl.searchParams.get('from') ?? '';
  const to = req.nextUrl.searchParams.get('to') ?? '';
  if (!DATE.test(from) || !DATE.test(to) || from > to) return new NextResponse('Invalid date range', { status: 400 });
  const supabase = await createClient();

  if (type === 'appointments') {
    const { data } = await supabase.from('appointments')
      .select('appointment_date, start_time, serial_no, status, patient_id, doctor_id')
      .gte('appointment_date', from).lte('appointment_date', to).order('appointment_date').limit(50000);
    const pids = [...new Set((data ?? []).map((r) => r.patient_id))];
    const dids = [...new Set((data ?? []).map((r) => r.doctor_id))];
    const [{ data: pats }, { data: docs }] = await Promise.all([
      pids.length ? supabaseAdmin.from('patients').select('id, uhid, full_name').in('id', pids) : Promise.resolve({ data: [] as any[] }),
      dids.length ? supabaseAdmin.from('users').select('id, full_name').in('id', dids) : Promise.resolve({ data: [] as any[] }),
    ]);
    const p = new Map((pats ?? []).map((x) => [x.id, x]));
    const d = new Map((docs ?? []).map((x) => [x.id, x.full_name]));
    const body = csv((data ?? []).map((r) => [r.appointment_date, r.start_time, r.serial_no, p.get(r.patient_id)?.uhid, p.get(r.patient_id)?.full_name, d.get(r.doctor_id), r.status]));
    return file(`appointments_${from}_${to}.csv`, 'Date,Time,Serial,UHID,Patient,Doctor,Status\n' + body);
  }

  if (type === 'payments') {
    const { data } = await supabase.from('payments')
      .select('created_at, tran_id, amount, status, payment_method, patient_id')
      .gte('created_at', `${from}T00:00:00+06:00`).lte('created_at', `${to}T23:59:59.999+06:00`).order('created_at').limit(50000);
    const pids = [...new Set((data ?? []).map((r) => r.patient_id).filter(Boolean))] as string[];
    const { data: pats } = pids.length ? await supabaseAdmin.from('patients').select('id, uhid, full_name').in('id', pids) : { data: [] as any[] };
    const p = new Map((pats ?? []).map((x) => [x.id, x]));
    const body = csv((data ?? []).map((r) => [r.created_at, r.tran_id, r.amount, r.status, r.payment_method, p.get(r.patient_id ?? '')?.uhid, p.get(r.patient_id ?? '')?.full_name]));
    return file(`payments_${from}_${to}.csv`, 'Date,Transaction,Amount,Status,Method,UHID,Patient\n' + body);
  }

  return new NextResponse('Unknown report', { status: 400 });
}
