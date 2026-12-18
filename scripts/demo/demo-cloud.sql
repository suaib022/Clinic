-- DEMO DATABASE ONLY (the public Oushodh Clinic demo hospital). Never run on a real hospital's database.
-- Creates demo patients and a function that rebuilds "today" for one doctor: 8 bookings around the current time,
-- 3 checked in, 20 past visits of history, plus wards, inpatients and emergency cases. pg_cron runs it every morning.
-- Run fictional-profiles.sql on the hosted demo to set up its three logins.
--   admin@demo.clinic.local, and the doctor/compounder pair the function picks (on the Oushodh demo: doc-321985 / compounder_DOC-321985)
-- pg_cron: select cron.schedule('oushodh-demo-reset', '0 23 * * *', 'select public.demo_reset_day()');  -- 05:00 Dhaka

INSERT INTO public.patients (uhid, title, full_name, gender, mobile_no)
SELECT v.uhid, v.title, v.name, v.g, v.m FROM (VALUES
 ('DEMO-0001','Mr.','Kamrul Islam','Male','+8801710000001'),('DEMO-0002','Mrs.','Taslima Khatun','Female','+8801710000002'),
 ('DEMO-0003','Mrs.','Shirin Hossain','Female','+8801710000003'),('DEMO-0004','Mr.','Arif Hossain','Male','+8801710000004'),
 ('DEMO-0005','Mr.','Jahid Hasan','Male','+8801710000005'),('DEMO-0006','Ms.','Moushumi Akter','Female','+8801710000006'),
 ('DEMO-0007','Mr.','Abdul Karim','Male','+8801710000007'),('DEMO-0008','Mrs.','Sabina Yasmin','Female','+8801710000008'),
 ('DEMO-0009','Mr.','Rakib Uddin','Male','+8801710000009'),('DEMO-0010','Mrs.','Nasima Begum','Female','+8801710000010'),
 ('DEMO-0011','Mr.','Faruk Ahmed','Male','+8801710000011'),('DEMO-0012','Mrs.','Rubina Begum','Female','+8801710000012')) v(uhid,title,name,g,m)
WHERE NOT EXISTS (SELECT 1 FROM public.patients p WHERE p.uhid = v.uhid);

CREATE OR REPLACE FUNCTION public.demo_reset_day() RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_doc uuid; v_comp uuid; v_now timestamptz := now(); v_slot0 timestamptz; v_ids uuid[] := '{}'; v_id uuid; i int;
  v_pat uuid[]; v_dow int := extract(dow from (now() at time zone 'Asia/Dhaka'));
  v_dur int[] := ARRAY[9,8,10,9,7,12,9,8,11,9,6,13,9,10,8,9,14,9,7,10];
BEGIN
  -- doctor codes are random per database, so take the first seeded compounder and the doctor assigned to them
  SELECT c.id, c.assigned_doctor_id INTO v_comp, v_doc FROM compounders c JOIN users u ON u.id = c.id JOIN users d ON d.id = c.assigned_doctor_id
   WHERE u.email LIKE 'compounder\_%' AND d.role = 'doctor' ORDER BY (d.email = 'doc-321985@staff.clinic.local') DESC, d.full_name LIMIT 1;
  IF v_doc IS NULL OR v_comp IS NULL THEN RETURN 'demo accounts missing'; END IF;
  SELECT array_agg(id ORDER BY uhid) INTO v_pat FROM patients WHERE uhid LIKE 'DEMO-%';

  -- Reset demo pharmacy records before their appointments are removed.
  DELETE FROM public.clinic_prescriptions;
  DELETE FROM public.pharmacy_batches;
  -- clear this doctor's queue state
  SET LOCAL session_replication_role = replica;
  DELETE FROM queue_events WHERE doctor_id = v_doc OR appointment_id IN (SELECT id FROM appointments WHERE doctor_id = v_doc);
  DELETE FROM dss_appointment_tracking WHERE appointment_id IN (SELECT id FROM appointments WHERE doctor_id = v_doc);
  DELETE FROM consultation_analytics_logs WHERE doctor_id = v_doc;
  DELETE FROM walk_in_requests WHERE appointment_id IN (SELECT id FROM appointments WHERE doctor_id = v_doc);
  DELETE FROM dss_suggestion_dismissals WHERE doctor_id = v_doc;
  IF to_regclass('public.notifications') IS NOT NULL THEN
    EXECUTE 'DELETE FROM notifications WHERE doctor_id = $1 OR appointment_id IN (SELECT id FROM appointments WHERE doctor_id = $1)' USING v_doc;
  END IF;
  DELETE FROM appointments WHERE doctor_id = v_doc;
  DELETE FROM doctor_session_pauses WHERE session_id IN (SELECT id FROM doctor_sessions WHERE doctor_id = v_doc);
  DELETE FROM doctor_sessions WHERE doctor_id = v_doc;
  SET LOCAL session_replication_role = origin;

  -- 20 past visits two days ago, so the wait-time engine has history
  FOR i IN 1..20 LOOP
    INSERT INTO appointments (patient_id, doctor_id, appointment_date, start_time, end_time, status, serial_no, scheduled_start,
      slot_minutes, visit_type, visit_source, payment_status, checked_in_at, consult_started_at, consult_ended_at)
    VALUES (v_pat[1 + (i % 12)], v_doc, ((v_now - interval '2 days') AT TIME ZONE 'Asia/Dhaka')::date,
      ((v_now - interval '2 days' + (i * 12) * interval '1 minute') AT TIME ZONE 'Asia/Dhaka')::time,
      ((v_now - interval '2 days' + (i * 12 + 10) * interval '1 minute') AT TIME ZONE 'Asia/Dhaka')::time,
      'completed', 100 + i, v_now - interval '2 days' + (i * 12) * interval '1 minute', 10, 'new', 'online', 'paid',
      v_now - interval '2 days' + (i * 12) * interval '1 minute', v_now - interval '2 days' + (i * 12) * interval '1 minute',
      v_now - interval '2 days' + (i * 12 + v_dur[i]) * interval '1 minute') RETURNING id INTO v_id;
    INSERT INTO consultation_analytics_logs (appointment_id, doctor_id, patient_id, visit_type, consult_started_at, consult_ended_at, consult_duration_minutes)
    VALUES (v_id, v_doc, v_pat[1 + (i % 12)], 'new', v_now - interval '2 days' + (i * 12) * interval '1 minute',
            v_now - interval '2 days' + (i * 12 + v_dur[i]) * interval '1 minute', v_dur[i]);
  END LOOP;

  -- today's session from 30 minutes ago, 8 bookings on 10-minute slots
  v_slot0 := date_trunc('minute', v_now) - interval '30 minutes';
  DELETE FROM doctor_schedules WHERE doctor_id = v_doc AND day_of_week = v_dow;
  INSERT INTO doctor_schedules (doctor_id, day_of_week, start_time, end_time, slot_duration_minutes, is_active)
  VALUES (v_doc, v_dow, (v_slot0 AT TIME ZONE 'Asia/Dhaka')::time, '23:59', 10, true);
  FOR i IN 1..8 LOOP
    INSERT INTO appointments (patient_id, doctor_id, appointment_date, start_time, end_time, status, serial_no, scheduled_start, slot_minutes, visit_type, visit_source, payment_status)
    VALUES (v_pat[i], v_doc, (v_slot0 AT TIME ZONE 'Asia/Dhaka')::date,
      ((v_slot0 + (i - 1) * interval '10 minutes') AT TIME ZONE 'Asia/Dhaka')::time,
      ((v_slot0 + i * interval '10 minutes') AT TIME ZONE 'Asia/Dhaka')::time,
      'scheduled', i, v_slot0 + (i - 1) * interval '10 minutes', 10, CASE WHEN i % 3 = 0 THEN 'follow_up' ELSE 'new' END, 'online', 'paid')
    RETURNING id INTO v_id;
    v_ids := v_ids || v_id;
  END LOOP;
  -- check in serials 1, 2 and 5 as the compounder (so every queue event is recorded the normal way)
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_comp, 'role', 'authenticated')::text, true);
  PERFORM dss_check_in(v_ids[1], 'demo-' || gen_random_uuid());
  PERFORM dss_check_in(v_ids[2], 'demo-' || gen_random_uuid());
  PERFORM dss_check_in(v_ids[5], 'demo-' || gen_random_uuid());
  PERFORM set_config('request.jwt.claims', '', true);

  -- wards, inpatients and emergency department
  DELETE FROM emergency_cases; DELETE FROM admissions; DELETE FROM beds; DELETE FROM wards;
  INSERT INTO wards (name, kind, floor, sort_order) VALUES
   ('Medicine Ward (Male)','general','2nd floor',0),('Medicine Ward (Female)','general','2nd floor',1),('Surgery Ward','surgical','3rd floor',2),
   ('Cabins','cabin','4th floor',3),('ICU','icu','1st floor',4),('Emergency Observation','emergency','Ground floor',5);
  INSERT INTO beds (ward_id, label, daily_rate)
  SELECT w.id, v.prefix || '-' || lpad(g::text, 2, '0'), v.rate
  FROM (VALUES ('Medicine Ward (Male)','M',12,800),('Medicine Ward (Female)','F',12,800),('Surgery Ward','S',8,1200),('Cabins','C',6,3500),('ICU','ICU',6,12000),('Emergency Observation','ER',6,500)) v(name,prefix,n,rate)
  JOIN wards w ON w.name = v.name CROSS JOIN LATERAL generate_series(1, v.n) g;
  INSERT INTO admissions (patient_name, bed_id, ward_id, attending_doctor_id, source, reason, admitted_at)
  SELECT a.name, b.id, b.ward_id, v_doc, a.src, a.reason, v_now - (a.hrs || ' hours')::interval
  FROM (VALUES
   ('M-01','Abdul Karim',52,'Dengue with warning signs; IV fluid, platelet monitoring','emergency'),('M-02','Jahid Hasan',30,'Community-acquired pneumonia','opd'),
   ('M-04','Faruk Ahmed',76,'Uncontrolled type 2 diabetes with foot ulcer','opd'),('M-05','Habibur Rahman',12,'Acute gastroenteritis with dehydration','emergency'),
   ('M-07','Rakib Uddin',100,'Enteric fever','opd'),('M-09','Kamrul Islam',6,'Hypertensive urgency','emergency'),
   ('F-01','Taslima Khatun',40,'Severe anaemia in pregnancy (referral)','referral'),('F-02','Moushumi Akter',20,'Urinary tract infection with fever','opd'),
   ('F-03','Nasima Begum',64,'COPD exacerbation','emergency'),('F-06','Sabina Yasmin',8,'Dengue fever, NS1 positive','emergency'),
   ('F-08','Lima Sultana',28,'Acute pyelonephritis','opd'),('S-01','Parvin Akter',22,'Post-operative care: laparoscopic cholecystectomy','direct'),
   ('S-02','Shirin Hossain',46,'Appendicectomy, day 2','emergency'),('S-04','Rubina Begum',70,'Fracture neck of femur, awaiting surgery','emergency'),
   ('C-01','Arif Hossain',18,'Chest pain under observation, troponin pending','emergency'),('C-03','Mahbub Alam',90,'Post-stroke rehabilitation','referral'),
   ('ICU-01','Golam Mostafa',36,'Acute myocardial infarction after primary PCI','emergency'),('ICU-02','Rokeya Sultana',60,'Severe sepsis on ventilator support','referral'),
   ('ICU-04','Anwar Hossain',14,'Organophosphate poisoning','emergency'),('ER-02','Shafiq Islam',3,'Asthma attack, nebulisation','emergency')) a(bed,name,hrs,reason,src)
  JOIN beds b ON b.label = a.bed;
  UPDATE beds SET status = 'occupied' WHERE id IN (SELECT bed_id FROM admissions WHERE status = 'admitted');
  UPDATE beds SET status = 'cleaning' WHERE label IN ('M-03','F-04','S-03');
  UPDATE beds SET status = 'reserved' WHERE label IN ('C-02','ICU-03');
  UPDATE beds SET status = 'maintenance' WHERE label = 'M-12';
  INSERT INTO emergency_cases (patient_name, age, sex, phone, complaint, triage, status, arrived_at, seen_at, closed_at, assigned_doctor_id) VALUES
   ('Motaleb Mia',58,'male','01711000101','Central chest pain 40 min, sweating','red','in_treatment', v_now-interval '25 minutes', v_now-interval '24 minutes', null, v_doc),
   ('Unknown (RTA)',30,'male',null,'Road traffic accident, head injury, GCS 12','red','in_treatment', v_now-interval '18 minutes', v_now-interval '17 minutes', null, v_doc),
   ('Ayesha Siddika',24,'female','01811000202','High fever 4 days, abdominal pain, vomiting (dengue?)','orange','waiting', v_now-interval '14 minutes', null, null, null),
   ('Hasan Mahmud',8,'male','01911000303','Fever with convulsion at home','orange','waiting', v_now-interval '6 minutes', null, null, null),
   ('Rahima Khatun',67,'female','01611000404','Shortness of breath, known COPD','yellow','observation', v_now-interval '95 minutes', v_now-interval '70 minutes', null, v_doc),
   ('Babul Sheikh',41,'male','01511000505','Cut injury left hand, bleeding controlled','green','waiting', v_now-interval '35 minutes', null, null, null),
   ('Fatema Begum',35,'female','01311000606','Loose motion 6 times since morning','yellow','waiting', v_now-interval '22 minutes', null, null, null),
   ('Nazmul Huda',19,'male','01711000707','Sprained ankle while playing football','blue','waiting', v_now-interval '50 minutes', null, null, null),
   ('Shamima Nasrin',29,'female','01811000808','Allergic rash after new medicine','green','discharged', v_now-interval '5 hours', v_now-interval '4 hours 40 minutes', v_now-interval '3 hours', null),
   ('Ruhul Amin',52,'male','01911000909','Snake bite on right foot','red','referred', v_now-interval '7 hours', v_now-interval '7 hours', v_now-interval '6 hours', null),
   ('Shafiq Islam',33,'male','01611001010','Severe asthma attack','orange','admitted', v_now-interval '4 hours', v_now-interval '3 hours 55 minutes', v_now-interval '3 hours', null),
   ('Kulsum Akter',45,'female','01511001111','Headache and high blood pressure','yellow','discharged', v_now-interval '9 hours', v_now-interval '8 hours 30 minutes', v_now-interval '7 hours', null);
  RETURN 'demo day ready';
END $$;
REVOKE ALL ON FUNCTION public.demo_reset_day() FROM PUBLIC, anon, authenticated;

SELECT public.demo_reset_day();
