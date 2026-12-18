import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(request:Request) {
  const url=new URL(request.url);
  const code=url.searchParams.get('code');
  if(code && process.env.NEXT_PUBLIC_DEMO_MODE!=='1'){
    const supabase=await createClient();
    const {error}=await supabase.auth.exchangeCodeForSession(code);
    if(!error) return NextResponse.redirect(new URL('/patient/dashboard',url));
  }
  return NextResponse.redirect(new URL('/login?message=Sign+in+again+or+request+a+new+confirmation+link.',url));
}
