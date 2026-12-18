'use client';
import { useSyncExternalStore } from 'react';

function subscribe(listener:()=>void) {
  window.addEventListener('storage',listener);
  window.addEventListener('clinic-language',listener);
  return ()=>{window.removeEventListener('storage',listener);window.removeEventListener('clinic-language',listener);};
}
export function useBangla() {
  return useSyncExternalStore(subscribe,()=>localStorage.getItem('clinic-lang')==='bn',()=>false);
}
export function ClinicLanguage() {
  const bn=useBangla();
  return <button type="button" className="btn btn-sm admin-btn-ghost" lang={bn?'en':'bn'}
    onClick={()=>{localStorage.setItem('clinic-lang',bn?'en':'bn');window.dispatchEvent(new Event('clinic-language'));}}>
    {bn?'English':'বাংলা'}
  </button>;
}
export const navBangla:Record<string,string>={
  'Dashboard':'ড্যাশবোর্ড','Notifications':'বিজ্ঞপ্তি','Appointments':'অ্যাপয়েন্টমেন্ট','Book Appointment':'অ্যাপয়েন্টমেন্ট নিন',
  'My Appointments':'আমার অ্যাপয়েন্টমেন্ট','Health':'স্বাস্থ্য','Medical Records':'চিকিৎসার নথি','My Family / Patients':'পরিবার / রোগী',
  'Access Log':'প্রবেশের ইতিহাস','Account':'অ্যাকাউন্ট','Profile Settings':'প্রোফাইল সেটিংস','Today':'আজ','Chamber Desk':'চেম্বার',
  'Live Queue':'লাইভ সিরিয়াল',"Today's Appointments":'আজকের অ্যাপয়েন্টমেন্ট','Patients':'রোগী','All Appointments':'সব অ্যাপয়েন্টমেন্ট',
  'Patient Records':'রোগীর নথি','Patient Feedback':'রোগীর মতামত','Availability':'সময়সূচি','My Schedule':'আমার সময়সূচি',
  'Leave Requests':'ছুটির আবেদন','Profile':'প্রোফাইল','Front desk':'অভ্যর্থনা','Billing & Payments':'বিল ও পেমেন্ট','Transactions':'লেনদেন',
  'Clinic':'ক্লিনিক','Doctors':'চিকিৎসক','Compounders':'কম্পাউন্ডার','Departments':'বিভাগ','Inpatient & Emergency':'আন্তঃবিভাগ ও জরুরি সেবা',
  'Wards & Beds':'ওয়ার্ড ও বেড','Emergency':'জরুরি বিভাগ','Queue':'সিরিয়াল','Live Clinic Board':'লাইভ ক্লিনিক বোর্ড','Queue Reports':'সিরিয়াল প্রতিবেদন',
  'Queue Settings':'সিরিয়াল সেটিংস','Flow Lab':'ফ্লো ল্যাব','Laboratory':'ল্যাবরেটরি','Lab Settings':'ল্যাব সেটিংস','Insights':'বিশ্লেষণ',
  'Health Insights':'স্বাস্থ্য বিশ্লেষণ','Feedback':'মতামত','Access':'প্রবেশাধিকার','Staff accounts':'কর্মী অ্যাকাউন্ট','Users & roles':'ব্যবহারকারী ও ভূমিকা',
  'Permissions':'অনুমতি','Settings':'সেটিংস','Add Walk-in':'সরাসরি আসা রোগী','Lab':'ল্যাব','Lab Queue':'ল্যাব সিরিয়াল',
  'Register / Queue Patient':'রোগী নিবন্ধন / সিরিয়াল','Reports':'রিপোর্ট','Test Feedback':'পরীক্ষার মতামত','Patient Portal':'রোগী পোর্টাল',
  'Doctor Panel':'চিকিৎসক প্যানেল','Admin Center':'প্রশাসন','Staff Portal':'কর্মী পোর্টাল','Lab Portal':'ল্যাব পোর্টাল',
  'Pharmacy':'ফার্মেসি','Prescriptions':'প্রেসক্রিপশন',
};
