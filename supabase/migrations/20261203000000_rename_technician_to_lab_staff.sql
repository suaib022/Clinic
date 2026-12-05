-- Rename the user_role value 'technician' to 'lab_staff'.
-- RENAME VALUE keeps every existing row (2 users) and every column default; only the
-- literal text used in RLS policies and helper functions must be rewritten below.
-- Deploy together with the app change that compares role = 'lab_staff' (see lib/lab, lib/auth, app/lab, app/login).

ALTER TYPE public.user_role RENAME VALUE 'technician' TO 'lab_staff';

-- RLS policies (recreated with the same command, roles and predicates; only the role literal changes)
DROP POLICY IF EXISTS lab_orders_read ON public.lab_orders;
CREATE POLICY lab_orders_read ON public.lab_orders FOR SELECT TO authenticated USING (
  (public.get_user_role() = ANY (ARRAY['admin'::text, 'lab_staff'::text]))
  OR ((ordering_doctor_id IS NOT NULL) AND public.dss_can_manage(ordering_doctor_id))
  OR (patient_id IN (SELECT p.id FROM public.patients p WHERE p.auth_user_id = auth.uid()))
);

DROP POLICY IF EXISTS lab_items_read ON public.lab_queue_items;
CREATE POLICY lab_items_read ON public.lab_queue_items FOR SELECT TO authenticated USING (
  (public.get_user_role() = ANY (ARRAY['admin'::text, 'lab_staff'::text, 'doctor'::text, 'compounder'::text]))
  OR (patient_id IN (SELECT p.id FROM public.patients p WHERE p.auth_user_id = auth.uid()))
);

DROP POLICY IF EXISTS lab_events_read ON public.lab_events;
CREATE POLICY lab_events_read ON public.lab_events FOR SELECT TO authenticated USING (
  public.get_user_role() = ANY (ARRAY['admin'::text, 'lab_staff'::text])
);

DROP POLICY IF EXISTS lab_feedbacks_read ON public.lab_feedbacks;
CREATE POLICY lab_feedbacks_read ON public.lab_feedbacks FOR SELECT TO authenticated USING (
  (public.get_user_role() = ANY (ARRAY['admin'::text, 'lab_staff'::text]))
  OR (patient_id IN (SELECT p.id FROM public.patients p WHERE p.auth_user_id = auth.uid()))
);

-- Helper functions (same signatures, attributes and search_path as the live versions)
CREATE OR REPLACE FUNCTION public._lab_require_staff()
RETURNS text
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $fn$
DECLARE v_role text := public._lab_role();
BEGIN
  IF v_role NOT IN ('admin', 'lab_staff') THEN RAISE EXCEPTION 'LAB_FORBIDDEN: lab staff only' USING ERRCODE = '42501'; END IF;
  RETURN v_role;
END $fn$;

CREATE OR REPLACE FUNCTION public._lab_can_handle_order(p_doctor uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $fn$
  SELECT public.get_user_role()::text IN ('admin', 'lab_staff') OR (p_doctor IS NOT NULL AND public.dss_can_manage(p_doctor))
$fn$;

-- lab_snapshot_input: body identical to the live function except the role literals.
CREATE OR REPLACE FUNCTION public.lab_snapshot_input(p_line_id uuid, p_date date DEFAULT NULL::date)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $fn$
DECLARE v_role text; v_date date := COALESCE(p_date, public.dss_today()); v_identity boolean; v_out jsonb;
BEGIN
  -- The service role (used only by the patient endpoint after an ownership check) gets the line without any names.
  IF auth.role() = 'service_role' THEN
    v_identity := false;
  ELSE
    v_role := public._lab_role();
    IF v_role NOT IN ('admin', 'lab_staff', 'doctor', 'compounder') THEN RAISE EXCEPTION 'LAB_FORBIDDEN: staff only' USING ERRCODE = '42501'; END IF;
    v_identity := v_role IN ('admin', 'lab_staff');
  END IF;
  SELECT jsonb_build_object(
    'server_now', now(),
    'date', v_date,
    'settings', (SELECT to_jsonb(st) - 'id' - 'updated_by' FROM public.dss_settings st WHERE id = 1),
    'line', jsonb_build_object('id', l.id, 'code', l.code, 'name', l.name, 'typical_min', l.typical_min),
    'session', (SELECT jsonb_build_object('id', s.id, 'status', s.status, 'opened_at', s.opened_at, 'closed_at', s.closed_at,
                  'pauses', COALESCE((SELECT jsonb_agg(jsonb_build_object('paused_at', p.paused_at, 'resumed_at', p.resumed_at, 'reason', p.reason) ORDER BY p.paused_at)
                                      FROM public.lab_line_pauses p WHERE p.session_id = s.id), '[]'::jsonb))
                FROM public.lab_line_sessions s WHERE s.line_id = l.id AND s.session_date = v_date),
    'items', COALESCE((SELECT jsonb_agg(jsonb_build_object(
                  'id', i.id, 'patient_id', i.patient_id, 'status', i.status, 'priority_level', i.priority_level,
                  'queued_at', i.queued_at, 'called_at', i.called_at, 'collected_at', i.collected_at,
                  'skipped_at', i.skipped_at, 'rejoined_at', i.rejoined_at,
                  'patient_name', CASE WHEN v_identity THEN pt.full_name END,
                  'patient_uhid', CASE WHEN v_identity THEN pt.uhid END,
                  'tests', (SELECT jsonb_agg(jsonb_build_object('order_id', o.id, 'name', t.name, 'status', o.status) ORDER BY t.name)
                            FROM public.lab_orders o JOIN public.lab_test_types t ON t.id = o.test_type_id WHERE o.queue_item_id = i.id),
                  -- Other lines this patient still has to visit today (for the routing suggestion).
                  'other_lines', (SELECT jsonb_agg(DISTINCT jsonb_build_object('line_id', t2.line_id, 'must_first', t2.must_first))
                            FROM public.lab_orders o2 JOIN public.lab_test_types t2 ON t2.id = o2.test_type_id
                            WHERE o2.patient_id = i.patient_id AND t2.line_id <> l.id
                              AND (o2.status = 'ordered' AND o2.order_date = v_date
                                   OR o2.status = 'queued' AND EXISTS (SELECT 1 FROM public.lab_queue_items q2 WHERE q2.id = o2.queue_item_id AND q2.queue_date = v_date))))
                ORDER BY i.queued_at)
              FROM public.lab_queue_items i JOIN public.patients pt ON pt.id = i.patient_id
              WHERE i.line_id = l.id AND i.queue_date = v_date AND i.status <> 'cancelled'), '[]'::jsonb),
    'history', COALESCE((SELECT jsonb_agg(d) FROM (SELECT round(extract(epoch FROM (h.collected_at - h.called_at)) / 60.0, 2) AS d
                 FROM public.lab_queue_items h WHERE h.line_id = l.id AND h.status = 'collected' AND h.called_at IS NOT NULL
                   AND h.collected_at > h.called_at AND h.collected_at - h.called_at < interval '2 hours'
                 ORDER BY h.collected_at DESC LIMIT 200) x), '[]'::jsonb),
    'my_undo', CASE WHEN v_identity THEN (SELECT jsonb_build_object('event_id', q.id, 'type', q.event_type, 'at', q.occurred_at,
                  'message', q.metadata -> 'result' ->> 'message')
                FROM public.lab_events q
                WHERE q.line_id = l.id AND q.actor_user_id = auth.uid() AND q.request_key IS NOT NULL
                  AND q.event_type IN ('lab_call', 'sample_collected', 'lab_skip', 'lab_rejoin', 'report_ready')
                  AND (q.metadata -> 'result' ->> 'ok')::boolean
                  AND q.occurred_at > now() - make_interval(secs => (SELECT undo_window_sec FROM public.dss_settings WHERE id = 1))
                  AND NOT EXISTS (SELECT 1 FROM public.lab_events u WHERE u.event_type = 'undo' AND u.metadata ->> 'undo_of' = q.id::text)
                ORDER BY q.occurred_at DESC LIMIT 1) END
  ) INTO v_out
  FROM public.lab_lines l WHERE l.id = p_line_id;
  RETURN v_out;
END $fn$;

-- Existing staff rows: nothing to rewrite (RENAME VALUE follows the rows automatically).
