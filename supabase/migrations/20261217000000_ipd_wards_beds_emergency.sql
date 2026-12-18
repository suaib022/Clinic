-- Inpatient (IPD) and emergency module: wards, beds, admissions and emergency cases.
-- Staff (admin, doctor, compounder) can read; all writes go through server actions that check the role
-- first and use the service role, the same pattern as the rest of the admin area.

CREATE TABLE IF NOT EXISTS public.wards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE CHECK (char_length(name) BETWEEN 2 AND 80),
  kind text NOT NULL DEFAULT 'general' CHECK (kind IN ('general', 'cabin', 'icu', 'hdu', 'nicu', 'emergency', 'maternity', 'surgical', 'isolation')),
  floor text,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.beds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ward_id uuid NOT NULL REFERENCES public.wards(id) ON DELETE CASCADE,
  label text NOT NULL CHECK (char_length(label) BETWEEN 1 AND 20),
  status text NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'occupied', 'cleaning', 'maintenance', 'reserved')),
  daily_rate numeric(10, 2) NOT NULL DEFAULT 0 CHECK (daily_rate >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (ward_id, label)
);
CREATE INDEX IF NOT EXISTS beds_ward_idx ON public.beds (ward_id);

CREATE TABLE IF NOT EXISTS public.admissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid REFERENCES public.patients(id) ON DELETE SET NULL,
  patient_name text NOT NULL CHECK (char_length(patient_name) BETWEEN 2 AND 120),
  bed_id uuid REFERENCES public.beds(id) ON DELETE SET NULL,
  ward_id uuid REFERENCES public.wards(id) ON DELETE SET NULL,
  attending_doctor_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  source text NOT NULL DEFAULT 'opd' CHECK (source IN ('opd', 'emergency', 'referral', 'direct')),
  reason text,
  status text NOT NULL DEFAULT 'admitted' CHECK (status IN ('admitted', 'discharged', 'referred', 'lama', 'deceased')),
  admitted_at timestamptz NOT NULL DEFAULT now(),
  discharged_at timestamptz,
  discharge_note text,
  created_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS admissions_status_idx ON public.admissions (status, admitted_at DESC);
CREATE INDEX IF NOT EXISTS admissions_patient_idx ON public.admissions (patient_id);
-- One active admission per bed.
CREATE UNIQUE INDEX IF NOT EXISTS admissions_one_active_per_bed ON public.admissions (bed_id) WHERE status = 'admitted' AND bed_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.emergency_cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid REFERENCES public.patients(id) ON DELETE SET NULL,
  patient_name text NOT NULL CHECK (char_length(patient_name) BETWEEN 1 AND 120),
  age int CHECK (age IS NULL OR age BETWEEN 0 AND 130),
  sex text CHECK (sex IS NULL OR sex IN ('male', 'female', 'other')),
  phone text,
  complaint text NOT NULL CHECK (char_length(complaint) BETWEEN 2 AND 500),
  -- Triage colours as used in Bangladeshi emergency departments (red = immediate ... green = minor, blue = non-urgent).
  triage text NOT NULL DEFAULT 'yellow' CHECK (triage IN ('red', 'orange', 'yellow', 'green', 'blue')),
  status text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'in_treatment', 'observation', 'admitted', 'discharged', 'referred', 'left')),
  assigned_doctor_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  admission_id uuid REFERENCES public.admissions(id) ON DELETE SET NULL,
  notes text,
  arrived_at timestamptz NOT NULL DEFAULT now(),
  seen_at timestamptz,
  closed_at timestamptz,
  created_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS emergency_open_idx ON public.emergency_cases (status, arrived_at DESC);

ALTER TABLE public.wards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.beds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.emergency_cases ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS wards_staff_read ON public.wards;
CREATE POLICY wards_staff_read ON public.wards FOR SELECT TO authenticated
  USING (public.get_user_role() IN ('admin', 'doctor', 'compounder', 'lab_staff'));
DROP POLICY IF EXISTS beds_staff_read ON public.beds;
CREATE POLICY beds_staff_read ON public.beds FOR SELECT TO authenticated
  USING (public.get_user_role() IN ('admin', 'doctor', 'compounder', 'lab_staff'));
DROP POLICY IF EXISTS admissions_staff_read ON public.admissions;
CREATE POLICY admissions_staff_read ON public.admissions FOR SELECT TO authenticated
  USING (public.get_user_role() IN ('admin', 'doctor', 'compounder')
         OR patient_id IN (SELECT p.id FROM public.patients p WHERE p.auth_user_id = auth.uid()));
DROP POLICY IF EXISTS emergency_staff_read ON public.emergency_cases;
CREATE POLICY emergency_staff_read ON public.emergency_cases FOR SELECT TO authenticated
  USING (public.get_user_role() IN ('admin', 'doctor', 'compounder'));

-- Keep updated_at current.
CREATE OR REPLACE FUNCTION public._ipd_touch() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at := now(); RETURN NEW; END $$;
DROP TRIGGER IF EXISTS beds_touch ON public.beds;
CREATE TRIGGER beds_touch BEFORE UPDATE ON public.beds FOR EACH ROW EXECUTE FUNCTION public._ipd_touch();
DROP TRIGGER IF EXISTS admissions_touch ON public.admissions;
CREATE TRIGGER admissions_touch BEFORE UPDATE ON public.admissions FOR EACH ROW EXECUTE FUNCTION public._ipd_touch();
DROP TRIGGER IF EXISTS emergency_touch ON public.emergency_cases;
CREATE TRIGGER emergency_touch BEFORE UPDATE ON public.emergency_cases FOR EACH ROW EXECUTE FUNCTION public._ipd_touch();

-- Atomic admit / discharge / transfer, so a bed's status and its admission never disagree.
CREATE OR REPLACE FUNCTION public.ipd_admit(p_bed uuid, p_patient uuid, p_name text, p_doctor uuid, p_source text, p_reason text, p_by uuid, p_emergency uuid DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_ward uuid; v_status text; v_id uuid;
BEGIN
  SELECT ward_id, status INTO v_ward, v_status FROM beds WHERE id = p_bed FOR UPDATE;
  IF v_ward IS NULL THEN RAISE EXCEPTION 'IPD_BED_NOT_FOUND'; END IF;
  IF v_status NOT IN ('available', 'reserved') THEN RAISE EXCEPTION 'IPD_BED_NOT_FREE'; END IF;
  INSERT INTO admissions (patient_id, patient_name, bed_id, ward_id, attending_doctor_id, source, reason, created_by)
  VALUES (p_patient, p_name, p_bed, v_ward, p_doctor, COALESCE(p_source, 'opd'), p_reason, p_by) RETURNING id INTO v_id;
  UPDATE beds SET status = 'occupied' WHERE id = p_bed;
  IF p_emergency IS NOT NULL THEN
    UPDATE emergency_cases SET status = 'admitted', admission_id = v_id, closed_at = now() WHERE id = p_emergency;
  END IF;
  RETURN v_id;
END $$;

CREATE OR REPLACE FUNCTION public.ipd_discharge(p_admission uuid, p_status text, p_note text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_bed uuid;
BEGIN
  IF p_status NOT IN ('discharged', 'referred', 'lama', 'deceased') THEN RAISE EXCEPTION 'IPD_BAD_STATUS'; END IF;
  UPDATE admissions SET status = p_status, discharged_at = now(), discharge_note = p_note
   WHERE id = p_admission AND status = 'admitted' RETURNING bed_id INTO v_bed;
  IF NOT FOUND THEN RAISE EXCEPTION 'IPD_NOT_ADMITTED'; END IF;
  IF v_bed IS NOT NULL THEN UPDATE beds SET status = 'cleaning' WHERE id = v_bed; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.ipd_transfer(p_admission uuid, p_to_bed uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_from uuid; v_ward uuid; v_status text;
BEGIN
  SELECT bed_id INTO v_from FROM admissions WHERE id = p_admission AND status = 'admitted' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'IPD_NOT_ADMITTED'; END IF;
  SELECT ward_id, status INTO v_ward, v_status FROM beds WHERE id = p_to_bed FOR UPDATE;
  IF v_ward IS NULL THEN RAISE EXCEPTION 'IPD_BED_NOT_FOUND'; END IF;
  IF v_status NOT IN ('available', 'reserved') THEN RAISE EXCEPTION 'IPD_BED_NOT_FREE'; END IF;
  UPDATE admissions SET bed_id = p_to_bed, ward_id = v_ward WHERE id = p_admission;
  UPDATE beds SET status = 'occupied' WHERE id = p_to_bed;
  IF v_from IS NOT NULL THEN UPDATE beds SET status = 'cleaning' WHERE id = v_from; END IF;
END $$;

REVOKE ALL ON FUNCTION public.ipd_admit(uuid, uuid, text, uuid, text, text, uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.ipd_discharge(uuid, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.ipd_transfer(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ipd_admit(uuid, uuid, text, uuid, text, text, uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.ipd_discharge(uuid, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.ipd_transfer(uuid, uuid) TO service_role;
