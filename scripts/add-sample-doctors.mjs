// Sample (fictional) doctors for departments that had none. Safe to re-run: existing emails are skipped.
// Run: node --env-file=.env.local scripts/add-sample-doctors.mjs
import { createClient } from '@supabase/supabase-js';
import { randomBytes } from 'node:crypto';

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

// [name, gender, departments.id, speciality, designation, degrees, fee, start, end]
const DOCTORS = [
  ['Dr. Tanvir Ahmed Siddique', 'male', 11, 'NEPHROLOGY', 'Consultant, Nephrology & Dialysis', 'MBBS, FCPS (Medicine), MD (Nephrology)', 1200, '09:00', '14:00'],
  ['Nusrat Jahan Mim', 'female', 12, 'NUTRITIONIST', 'Clinical Dietitian & Nutritionist', 'BSc, MSc (Food & Nutrition)', 800, '10:00', '16:00'],
  ['Dr. Farzana Haque Tithi', 'female', 15, 'GYNAE & OBSTETRICS', 'Consultant, Fertility & IVF', 'MBBS, FCPS (Obs & Gynae), Fellowship in Reproductive Medicine', 1500, '16:00', '20:00'],
  ['Dr. Imran Kabir Shuvo', 'male', 19, 'INTERNAL MEDICINE', 'Consultant, Preventive Health Check-up', 'MBBS, FCPS (Medicine)', 1000, '08:00', '13:00'],
  ['Dr. Ashiqur Rahman Nayeem', 'male', 23, 'MEDICINE', 'Consultant, Intensive Care', 'MBBS, FCPS (Medicine), MD (Critical Care)', 1300, '15:00', '19:00'],
  ['Dr. Sajjad Hossain Tuhin', 'male', 26, 'GENERAL & LAPAROSCOPIC SURGERY', 'Consultant, Laparoscopic Surgery', 'MBBS, FCPS (Surgery), FMAS', 1200, '17:00', '21:00'],
  ['Dr. Faisal Mahmud Rafi', 'male', 31, 'NEUROLOGY', 'Consultant, Neuro Medicine', 'MBBS, FCPS (Medicine), MD (Neurology)', 1300, '10:00', '15:00'],
  ['Dr. Sadia Afrin Chowdhury', 'female', 33, 'PEDIATRICS & NEONATOLOGIST', 'Consultant, Neonatology (NICU)', 'MBBS, FCPS (Paediatrics), MD (Neonatology)', 1200, '09:00', '13:00'],
  ['Dr. Rakibul Islam Pranto', 'male', 34, 'RADIOLOGY & IMAGING', 'Consultant, Nuclear Medicine', 'MBBS, MPhil (Nuclear Medicine)', 1100, '09:00', '15:00'],
  ['Dr. Mehnaz Karim', 'female', 40, 'CHILD CARDIOLOGIST', 'Consultant, Paediatric Cardiology', 'MBBS, FCPS (Paediatrics), MD (Paediatric Cardiology)', 1500, '15:00', '19:00'],
  ['Dr. Shamima Nasrin Lopa', 'female', 49, 'RADIOLOGY & IMAGING', 'Consultant, Radiology & Imaging', 'MBBS, FCPS (Radiology & Imaging)', 1000, '08:00', '14:00'],
  ['Dr. Zubair Alam Sifat', 'male', 5, 'CARDIOLOGY', 'Consultant, Cath Lab & Interventional Cardiology', 'MBBS, MD (Cardiology)', 1500, '16:00', '20:00'],
  ['Dr. Nabila Tasnim', 'female', 6, 'ONCOLOGY', 'Consultant, Medical Oncology & Chemotherapy', 'MBBS, FCPS (Radiotherapy)', 1500, '10:00', '14:00'],
  ['Dr. Nafis Iqbal Turjo', 'male', 8, 'CARDIOLOGY', 'Consultant, Coronary Care Unit', 'MBBS, D-Card, MD (Cardiology)', 1300, '09:00', '14:00'],
  ['Dr. Ishrat Zaman Orni', 'female', 54, 'PAEDIATRICS', 'Medical Officer, Vaccination Center', 'MBBS, DCH', 800, '09:00', '17:00'],
  ['Dr. Raisa Mahjabin', 'female', 18, 'Foetal medicine', 'Consultant, Foetal Medicine', 'MBBS, FCPS (Obs & Gynae), Fellowship in Foetal Medicine', 1400, '16:00', '20:00'],
  ['Dr. Mahir Sharif Anik', 'male', 16, 'Pediatric Gastroenterology', 'Consultant, Paediatric Gastroenterology', 'MBBS, FCPS (Paediatrics), MD (Paediatric Gastroenterology)', 1300, '17:00', '21:00'],
];

const DAYS = [6, 0, 1, 2, 3, 4]; // Saturday to Thursday, the same working week as the other doctors
const must = ({ data, error }) => { if (error) throw new Error(error.message); return data; };

const specs = new Map(must(await db.from('specialities').select('id, name')).map((s) => [s.name, s.id]));
for (const d of DOCTORS) if (!specs.has(d[3])) throw new Error(`Unknown speciality ${d[3]}`);
let nextId = must(await db.from('legacy_doctors').select('id').order('id', { ascending: false }).limit(1))[0].id;

let added = 0;
for (const [name, gender, deptId, spec, designation, degrees, fee, start, end] of DOCTORS) {
  const email = `${name.replace(/^Dr\. /, '').toLowerCase().replace(/ +/g, '.')}@staff.clinic.local`;
  if (must(await db.from('users').select('id').eq('email', email)).length) continue;
  // Random throwaway password: an admin resets it from Admin > Staff before the doctor signs in.
  const { data, error } = await db.auth.admin.createUser({
    email, password: `${randomBytes(18).toString('base64url')}!9a`, email_confirm: true,
    user_metadata: { full_name: name, must_change_password: true },
  });
  if (error) throw new Error(error.message);
  const id = data.user.id;
  const image = `/assets/img/doctors/${gender}-1.svg`;
  must(await db.from('users').upsert({ id, email, full_name: name, role: 'doctor', avatar_url: image }));
  must(await db.from('doctors').upsert({ id, doctor_id: `DOC-${100000 + (randomBytes(3).readUIntBE(0, 3) % 900000)}`, consultation_fee: fee, avatar_url: image }));
  must(await db.from('doctor_specialities').insert({ doctor_id: id, speciality_id: specs.get(spec) }));
  must(await db.from('doctor_schedules').insert(DAYS.map((day_of_week) => ({ doctor_id: id, day_of_week, start_time: start, end_time: end, slot_duration_minutes: 15, is_active: true }))));
  must(await db.from('legacy_doctors').insert({ id: ++nextId, user_id: id, name, designation, speciality: `${degrees} | ${designation}`, hospital: 'Clinic', image_url: image, dept_id: deptId }));
  added++;
}
console.log(`Added ${added} doctors`);
