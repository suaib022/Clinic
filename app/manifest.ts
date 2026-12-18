import type { MetadataRoute } from 'next';
import { HOSPITAL_NAME } from '@/lib/site/brand';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name:HOSPITAL_NAME,short_name:'Oushodh',start_url:'/patient/dashboard',scope:'/',
    display:'standalone',theme_color:'#087764',background_color:'#f6faf9',
    icons:[192,512].map(n=>({src:'/icon-'+n+'.png',sizes:n+'x'+n,type:'image/png'})),
  };
}
