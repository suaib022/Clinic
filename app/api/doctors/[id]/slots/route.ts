import { supabaseAdmin } from "@/lib/supabase/admin";
import { NextResponse } from "next/server";
import { generateSlots } from "@/lib/slots";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { searchParams } = new URL(request.url);
  const dateStr = searchParams.get('date'); // YYYY-MM-DD
  if (!dateStr) return NextResponse.json({ error: 'Date is required' }, { status: 400 });
  
  // Service role: under RLS a patient can't see others' bookings, so taken times looked free.
  // Only times and availability leave this route.
  const { slots, message } = await generateSlots(supabaseAdmin, id, dateStr);
  
  return NextResponse.json({ slots, message });
}
