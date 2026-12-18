import Pharmacy from '@/components/Pharmacy';

export default async function Page({searchParams}:{searchParams:Promise<{q?:string}>}) {
  return <Pharmacy area="patient" q={(await searchParams).q||''}/>;
}
