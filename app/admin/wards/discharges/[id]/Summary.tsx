'use client';
import {useState} from 'react';
import {HOSPITAL_NAME, HOSPITAL_NAME_BN} from '@/lib/site/brand';
import {DISCHARGE_LABEL} from '@/lib/ipd/constants';
import './summary.css';

type SummaryRecord = {
  id:string; patient_name:string; uhid?:string; doctor?:string; status:string; admitted_at:string; discharged_at:string;
  reason:string|null; discharge_note:string|null;
  ipd_stays:{id:number; ward_name:string; bed_label:string; started_at:string; daily_rate:number;
    amount:number; charged_days:number; estimated:boolean}[];
};
const outcomes: Record<string,string> = {discharged:'বাড়িতে ছাড়পত্র', referred:'অন্য হাসপাতালে প্রেরণ', lama:'চিকিৎসকের পরামর্শের বিরুদ্ধে প্রস্থান',deceased:'মৃত্যু'};
export default function Summary({record:a}:{record:SummaryRecord}) {
  const [bn,setBn]=useState(false);
  const t=(en:string,bd:string)=>bn?bd:en;
  const money=(n:number)=>'৳ '+Number(n).toLocaleString(t('en-IN','bn-BD'),{minimumFractionDigits:2,maximumFractionDigits:2});
  const date=(iso:string)=>new Date(iso).toLocaleString(t('en-GB','bn-BD'),{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Dhaka'});
  const total=a.ipd_stays.reduce((sum,s)=>sum+Math.round(s.amount*100),0)/100;
  return <>
    <nav className="d-flex flex-wrap gap-2 mb-3 d-print-none">
      <a href="/admin/wards/discharges" className="btn admin-btn-ghost">← {t('Discharges','ছাড়পত্র')}</a>
      <a href="/admin/wards" className="btn admin-btn-ghost">{t('Bed board','বেড তালিকা')}</a>
      <button className="btn admin-btn-ghost ms-auto" onClick={()=>setBn(!bn)}>{t('বাংলা','English')}</button>
      <button className="btn admin-btn-primary" onClick={()=>window.print()}>{t('Print / Save PDF','প্রিন্ট / পিডিএফ')}</button>
    </nav>
    <article className="admin-card ipd-summary" lang={t('en','bn')}>
      <header><strong>{t(HOSPITAL_NAME,HOSPITAL_NAME_BN)}</strong><span>{t('Inpatient discharge','রোগীর ছাড়পত্র')}</span></header>
      {process.env.NEXT_PUBLIC_DEMO_MODE==='1' && <p><b>{t('DEMO · Fictional record','ডেমো · কাল্পনিক তথ্য')}</b></p>}
      <h2>{a.patient_name}</h2>
      <small>{a.uhid && a.uhid+' · '}{t('Admission','ভর্তি')} #{a.id}</small>
      <dl>{[
        [t('Admitted','ভর্তির সময়'),date(a.admitted_at)],[t('Discharged','ছাড়ার সময়'),date(a.discharged_at)],
        [t('Attending doctor','দায়িত্বপ্রাপ্ত চিকিৎসক'),a.doctor],[t('Outcome','ফলাফল'),t(DISCHARGE_LABEL[a.status],outcomes[a.status])],
        [t('Admission reason','ভর্তির কারণ'),a.reason],[t('Discharge note','ছাড়পত্রের মন্তব্য'),a.discharge_note]
      ].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value||'—'}</dd></div>)}</dl>
      <h3>{t('Bed charges','বেড ভাড়া')}</h3>
      {a.ipd_stays.some(s=>s.estimated) && <p className="alert alert-warning">{t('Estimated from the bed assigned when billing started. Verify earlier transfers before collection.','বিলিং শুরুর সময়ের বেড ধরে হিসাব করা হয়েছে। টাকা নেওয়ার আগে আগের বেড যাচাই করুন।')}</p>}
      {!a.ipd_stays.length ? <p>{t('No billing history available','বিলের তথ্য পাওয়া যায়নি')}</p> :
      <div className="table-responsive"><table className="table">
        <thead><tr><th>{t('Ward / bed','ওয়ার্ড / বেড')}</th><th>{t('Days','দিন')}</th><th>{t('Daily rate','দৈনিক ভাড়া')}</th><th>{t('Amount','টাকা')}</th></tr></thead>
        <tbody>{a.ipd_stays.map(s=><tr key={s.id}><td>{s.ward_name} · {s.bed_label}<br/><small>{date(s.started_at)}</small></td>
          <td>{s.charged_days.toLocaleString(t('en','bn'))}</td><td>{money(s.daily_rate)}</td><td>{money(s.amount)}</td></tr>)}</tbody>
        <tfoot><tr><th colSpan={3}>{t('Bed charges only','শুধু বেড ভাড়া')}</th><th>{money(total)}</th></tr></tfoot>
      </table></div>}
      <small>{t('Each started 24-hour period uses the rate in effect at its start. Times are in Dhaka time. This statement does not confirm payment.',
        'ভর্তির পর প্রতি ২৪ ঘণ্টার শুরুতে প্রযোজ্য ভাড়া ধরা হয়েছে। সময় ঢাকার স্থানীয় সময়। এটি টাকা পরিশোধের রসিদ নয়।')}</small>
      <footer>{t('Reviewed by / signature','যাচাইকারীর স্বাক্ষর')}</footer>
    </article>
  </>;
}
