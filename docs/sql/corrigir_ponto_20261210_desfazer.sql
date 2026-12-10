-- =====================================================================
-- OmniBiz · 10/12/2026 — DESFAZ corrigir_ponto_20261210_aplicar.sql
--  * Apaga punch_admin_move_to_task, punch_admin_restore_void e
--    punch_period_is_closed.
--  * Repõe punch_admin_void_for_redo exatamente como estava antes.
--  Pontos já movidos/restaurados/anulados continuam como estão (não apaga dados).
-- =====================================================================
BEGIN;

DO $guard$
BEGIN
  IF to_regprocedure('public.punch_admin_void_for_redo(uuid,text)') IS NULL
     OR pg_get_functiondef('public.punch_admin_void_for_redo(uuid,text)'::regprocedure) NOT ILIKE '%punch_period_is_closed%' THEN
    RAISE EXCEPTION 'PARAR: a correção de ponto de 10/12 não está aplicada. Nada foi alterado.';
  END IF;
END
$guard$;

CREATE OR REPLACE FUNCTION public.punch_admin_void_for_redo(_id uuid, _reason text)
RETURNS time_entries
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_old public.time_entries%ROWTYPE;
  v_new public.time_entries%ROWTYPE;
  v_reason text := NULLIF(btrim(COALESCE(_reason, '')), '');
  v_mgr record;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Nao autenticado';
  END IF;

  IF v_reason IS NULL OR char_length(v_reason) < 5 THEN
    RAISE EXCEPTION 'Motivo obrigatorio para devolver o ponto';
  END IF;

  SELECT * INTO v_old
  FROM public.time_entries
  WHERE id = _id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Registro de ponto nao encontrado';
  END IF;

  IF NOT (public.is_super_admin(v_uid) OR public.is_company_manager(v_uid, v_old.company_id)) THEN
    RAISE EXCEPTION 'Apenas gestor ou super admin pode devolver ponto para refazer';
  END IF;

  IF v_old.voided_at IS NOT NULL THEN
    RETURN v_old;
  END IF;

  UPDATE public.time_entries
  SET ended_at = COALESCE(ended_at, started_at),
      paused_at = NULL,
      resumed_at = NULL,
      effective_minutes = 0,
      origin = 'manager_voided',
      entry_kind = 'work',
      voided_at = now(),
      voided_by = v_uid,
      void_reason = v_reason,
      last_edited_by = v_uid,
      last_edited_at = now(),
      last_edit_reason = 'Devolvido para refazer: ' || v_reason,
      updated_at = now()
  WHERE id = _id
  RETURNING * INTO v_new;

  INSERT INTO public.time_entries_audit(time_entry_id, company_id, action, changed_by, reason, changes)
  VALUES (
    _id,
    v_old.company_id,
    'update',
    v_uid,
    v_reason,
    jsonb_build_object(
      'voided_at', jsonb_build_object('old', v_old.voided_at, 'new', v_new.voided_at),
      'ended_at', jsonb_build_object('old', v_old.ended_at, 'new', v_new.ended_at),
      'effective_minutes', jsonb_build_object('old', v_old.effective_minutes, 'new', 0),
      'origin', jsonb_build_object('old', v_old.origin, 'new', v_new.origin),
      'void_reason', jsonb_build_object('old', v_old.void_reason, 'new', v_reason)
    )
  );

  IF v_old.task_id IS NOT NULL THEN
    UPDATE public.tasks
    SET status = CASE
          WHEN status IN ('em_andamento','concluido') THEN 'pendente'::public.task_status
          ELSE status
        END,
        started_at = CASE WHEN status IN ('em_andamento','concluido') THEN NULL ELSE started_at END,
        completed_at = CASE WHEN status = 'concluido' THEN NULL ELSE completed_at END,
        updated_at = now()
    WHERE id = v_old.task_id;
  END IF;

  FOR v_mgr IN
    SELECT DISTINCT user_id
    FROM public.user_roles
    WHERE company_id = v_old.company_id
      AND role IN ('manager','owner')
  LOOP
    PERFORM public._notify(
      v_old.company_id,
      v_mgr.user_id,
      v_old.task_id,
      'task_authorization_requested',
      'Ponto devolvido para refazer',
      'Motivo: ' || v_reason,
      'media',
      jsonb_build_object('time_entry_id', _id, 'voided_by', v_uid)
    );
  END LOOP;

  IF v_old.user_id IS NOT NULL THEN
    PERFORM public._notify(
      v_old.company_id,
      v_old.user_id,
      v_old.task_id,
      'task_authorization_requested',
      'Ponto liberado para refazer',
      'O registro anterior foi anulado pelo gestor. Motivo: ' || v_reason,
      'media',
      jsonb_build_object('time_entry_id', _id, 'voided_by', v_uid)
    );
  END IF;

  RETURN v_new;
END;
$function$;

DROP FUNCTION public.punch_admin_move_to_task(uuid,uuid,text);
DROP FUNCTION public.punch_admin_restore_void(uuid,text);
DROP FUNCTION public.punch_period_is_closed(uuid,uuid,timestamptz);

COMMIT;
