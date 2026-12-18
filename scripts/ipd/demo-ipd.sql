-- DEV / DEMO ONLY: a 50-bed layout with some admitted patients and emergency cases (fictional people).
-- Run against a local or demo database: docker exec -i supabase_db_Clinic psql -U postgres < scripts/ipd/demo-ipd.sql
BEGIN;
DELETE FROM emergency_cases; DELETE FROM admissions; DELETE FROM beds; DELETE FROM wards;
INSERT INTO wards (name, kind, floor, sort_order) VALUES
 ('Medicine Ward (Male)','general','2nd floor',0),('Medicine Ward (Female)','general','2nd floor',1),('Surgery Ward','surgical','3rd floor',2),
 ('Cabins','cabin','4th floor',3),('ICU','icu','1st floor',4),('Emergency Observation','emergency','Ground floor',5);
INSERT INTO beds (ward_id, label, daily_rate)
SELECT w.id, v.prefix || '-' || lpad(g::text, 2, '0'), v.rate
FROM (VALUES ('Medicine Ward (Male)','M',12,800),('Medicine Ward (Female)','F',12,800),('Surgery Ward','S',8,1200),('Cabins','C',6,3500),('ICU','ICU',6,12000),('Emergency Observation','ER',6,500)) v(name,prefix,n,rate)
JOIN wards w ON w.name = v.name CROSS JOIN LATERAL generate_series(1, v.n) g;

-- Admitted patients
WITH doc AS (SELECT id FROM users WHERE email = 'dss.doctor.a@clinic.test'), doc2 AS (SELECT id FROM users WHERE email = 'dss.doctor.b@clinic.test'),
adm(bed, name, hrs, reason, src, d) AS (VALUES
 ('M-01','Abdul Karim',52,'Dengue with warning signs; IV fluid, platelet monitoring','emergency',1),
 ('M-02','Jahid Hasan',30,'Community-acquired pneumonia','opd',2),
 ('M-04','Faruk Ahmed',76,'Uncontrolled type 2 diabetes with foot ulcer','opd',1),
 ('M-05','Habibur Rahman',12,'Acute gastroenteritis with dehydration','emergency',2),
 ('M-07','Rakib Uddin',100,'Enteric fever','opd',1),
 ('M-09','Kamrul Islam',6,'Hypertensive urgency','emergency',2),
 ('F-01','Taslima Khatun',40,'Severe anaemia in pregnancy (referral)','referral',1),
 ('F-02','Moushumi Akter',20,'Urinary tract infection with fever','opd',2),
 ('F-03','Nasima Begum',64,'COPD exacerbation','emergency',1),
 ('F-06','Sabina Yasmin',8,'Dengue fever, NS1 positive','emergency',1),
 ('F-08','Lima Sultana',28,'Acute pyelonephritis','opd',2),
 ('S-01','Parvin Akter',22,'Post-operative care: laparoscopic cholecystectomy','direct',2),
 ('S-02','Shirin Hossain',46,'Appendicectomy, day 2','emergency',2),
 ('S-04','Rubina Begum',70,'Fracture neck of femur, awaiting surgery','emergency',1),
 ('C-01','Arif Hossain',18,'Chest pain under observation, troponin pending','emergency',1),
 ('C-03','Mahbub Alam',90,'Post-stroke rehabilitation','referral',2),
 ('ICU-01','Golam Mostafa',36,'Acute myocardial infarction after primary PCI','emergency',1),
 ('ICU-02','Rokeya Sultana',60,'Severe sepsis on ventilator support','referral',2),
 ('ICU-04','Anwar Hossain',14,'Organophosphate poisoning','emergency',1),
 ('ER-02','Shafiq Islam',3,'Asthma attack, nebulisation','emergency',2))
INSERT INTO admissions (patient_id, patient_name, bed_id, ward_id, attending_doctor_id, source, reason, admitted_at)
SELECT (SELECT id FROM patients p WHERE p.full_name = a.name LIMIT 1), a.name, b.id, b.ward_id,
       CASE a.d WHEN 1 THEN (SELECT id FROM doc) ELSE (SELECT id FROM doc2) END, a.src, a.reason, now() - (a.hrs || ' hours')::interval
FROM adm a JOIN beds b ON b.label = a.bed;
UPDATE beds SET status = 'occupied' WHERE id IN (SELECT bed_id FROM admissions WHERE status = 'admitted');
UPDATE beds SET status = 'cleaning' WHERE label IN ('M-03','F-04','S-03');
UPDATE beds SET status = 'reserved' WHERE label IN ('C-02','ICU-03');
UPDATE beds SET status = 'maintenance' WHERE label IN ('M-12');

-- A discharged history so the 24 h numbers are real
INSERT INTO admissions (patient_name, ward_id, source, reason, status, admitted_at, discharged_at, discharge_note)
SELECT 'Sultana Razia', (SELECT id FROM wards WHERE name='Medicine Ward (Female)'), 'opd', 'Viral fever', 'discharged', now() - interval '3 days', now() - interval '5 hours', 'Improved; follow up in 7 days';

-- Emergency department
INSERT INTO emergency_cases (patient_name, age, sex, phone, complaint, triage, status, arrived_at, seen_at, closed_at, assigned_doctor_id) VALUES
 ('Motaleb Mia',58,'male','01711000101','Central chest pain 40 min, sweating','red','in_treatment', now()-interval '25 minutes', now()-interval '24 minutes', null,(SELECT id FROM users WHERE email='dss.doctor.a@clinic.test')),
 ('Unknown (RTA)',30,'male',null,'Road traffic accident, head injury, GCS 12','red','in_treatment', now()-interval '18 minutes', now()-interval '17 minutes', null,(SELECT id FROM users WHERE email='dss.doctor.b@clinic.test')),
 ('Ayesha Siddika',24,'female','01811000202','High fever 4 days, abdominal pain, vomiting (dengue?)','orange','waiting', now()-interval '14 minutes', null, null, null),
 ('Hasan Mahmud',8,'male','01911000303','Fever with convulsion at home','orange','waiting', now()-interval '6 minutes', null, null, null),
 ('Rahima Khatun',67,'female','01611000404','Shortness of breath, known COPD','yellow','observation', now()-interval '95 minutes', now()-interval '70 minutes', null,(SELECT id FROM users WHERE email='dss.doctor.a@clinic.test')),
 ('Babul Sheikh',41,'male','01511000505','Cut injury left hand, bleeding controlled','green','waiting', now()-interval '35 minutes', null, null, null),
 ('Fatema Begum',35,'female','01311000606','Loose motion 6 times since morning','yellow','waiting', now()-interval '22 minutes', null, null, null),
 ('Nazmul Huda',19,'male','01711000707','Sprained ankle while playing football','blue','waiting', now()-interval '50 minutes', null, null, null),
 ('Shamima Nasrin',29,'female','01811000808','Allergic rash after new medicine','green','discharged', now()-interval '5 hours', now()-interval '4 hours 40 minutes', now()-interval '3 hours', null),
 ('Ruhul Amin',52,'male','01911000909','Snake bite on right foot','red','referred', now()-interval '7 hours', now()-interval '7 hours', now()-interval '6 hours', null),
 ('Shafiq Islam',33,'male','01611001010','Severe asthma attack','orange','admitted', now()-interval '4 hours', now()-interval '3 hours 55 minutes', now()-interval '3 hours', null),
 ('Kulsum Akter',45,'female','01511001111','Headache and high blood pressure','yellow','discharged', now()-interval '9 hours', now()-interval '8 hours 30 minutes', now()-interval '7 hours', null);
COMMIT;
