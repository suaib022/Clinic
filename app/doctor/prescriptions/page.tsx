import Pharmacy from '@/components/Pharmacy';

export default async function Page({searchParams}:{searchParams:Promise<{q?:string}>}) {
  return <Pharmacy area="doctor" q={(await searchParams).q||''}/>;
}
