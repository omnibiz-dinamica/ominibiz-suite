-- =====================================================================
-- OmniBiz · 10/12/2026 — Passo 4: corrigir ponto batido errado (gestor)
--
--  1. public.punch_period_is_closed(empresa, funcionário, data): diz se a folha
--     desse mês está FECHADA (fechado_gestor ou disponivel_contabilidade).
--     Folha assinada continua corrigível (decisão do dono, SUP-301).
--  2. public.punch_admin_void_for_redo (já existia): mesmo comportamento, mais
--       * bloqueia se a folha do mês estiver fechada;
--       * guarda também a pausa atual no histórico (para poder restaurar);
--       * não notifica o próprio gestor que anulou (os outros gestores e o
--         funcionário continuam a receber uma notificação cada).
--  3. public.punch_admin_move_to_task(ponto, tarefa, motivo): passa um ponto
--     fechado para a tarefa certa do MESMO funcionário. A tarefa antiga volta a
--     pendente se ficar sem ponto; a nova fica concluída com o horário do ponto.
--     O valor do ponto é recalculado (trigger existente). 1 notificação ao
--     funcionário.
--  4. public.punch_admin_restore_void(ponto, motivo): desfaz uma anulação com
--     os valores guardados no histórico. Barra se o ponto anulado estava aberto,
--     se a tarefa já tem outro ponto ou se o horário colide com outro ponto do
--     funcionário. 1 notificação ao funcionário.
--  Todas: só gestor/owner da empresa do ponto ou Super Admin, motivo com pelo
--  menos 5 caracteres, histórico em time_entries_audit.
--
--  Não mexe em dados existentes. Desfazer: corrigir_ponto_20261210_desfazer.sql
-- =====================================================================
BEGIN;

DO $guard$
BEGIN
  IF to_regprocedure('public.punch_admin_void_for_redo(uuid,text)') IS NULL THEN
    RAISE EXCEPTION 'PARAR: public.punch_admin_void_for_redo(uuid,text) não existe. Nada foi alterado.';
  END IF;
  IF pg_get_functiondef('public.punch_admin_void_for_redo(uuid,text)'::regprocedure) NOT ILIKE '%Devolvido para refazer: %'
     OR pg_get_functiondef('public.punch_admin_void_for_redo(uuid,text)'::regprocedure) ILIKE '%punch_period_is_closed%' THEN
    RAISE EXCEPTION 'PARAR: punch_admin_void_for_redo não é a versão esperada (já aplicado ou mudou). Nada foi alterado.';
  END IF;
  IF to_regprocedure('public.punch_period_is_closed(uuid,uuid,timestamptz)') IS NOT NULL
     OR to_regprocedure('public.punch_admin_move_to_task(uuid,uuid,text)') IS NOT NULL
     OR to_regprocedure('public.punch_admin_restore_void(uuid,text)') IS NOT NULL THEN
    RAISE EXCEPTION 'PARAR: as funções novas já existem. Nada foi alterado.';
  END IF;
  IF to_regclass('public.time_entries_audit') IS NULL OR to_regclass('public.time_entry_pauses') IS NULL
     OR to_regclass('public.timesheet_periods') IS NULL THEN
    RAISE EXCEPTION 'PARAR: faltam tabelas esperadas (time_entries_audit / time_entry_pauses / timesheet_periods). Nada foi alterado.';
  END IF;
  IF to_regprocedure('public._notify(uuid,uuid,uuid,notification_event,text,text,notification_priority,jsonb)') IS NULL
     OR to_regprocedure('public.is_company_manager(uuid,uuid)') IS NULL
     OR to_regprocedure('public.is_super_admin(uuid)') IS NULL THEN
    RAISE EXCEPTION 'PARAR: faltam funções esperadas (_notify / permissões). Nada foi alterado.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid
                 WHERE t.typname = 'notification_event' AND e.enumlabel = 'punch_adjusted') THEN
    RAISE EXCEPTION 'PARAR: notification_event não tem punch_adjusted. Nada foi alterado.';
  END IF;
  IF (SELECT count(*) FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid
      WHERE t.typname = 'timesheet_status' AND e.enumlabel IN ('fechado_gestor','disponivel_contabilidade')) <> 2 THEN
    RAISE EXCEPTION 'PARAR: timesheet_status não tem fechado_gestor/disponivel_contabilidade. Nada foi alterado.';
  END IF;
END
$guard$;

-- 1) Folha fechada? Considera o mês do ponto em qualquer fuso (±14h), para
--    nunca deixar passar um ponto perto da meia-noite do último dia do mês.
CREATE FUNCTION public.punch_period_is_closed(_company_id uuid, _user_id uuid, _at timestamptz)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $f$
  SELECT EXISTS (
    SELECT 1 FROM public.timesheet_periods tp
    WHERE tp.company_id = _company_id
      AND tp.employee_id = _user_id
      AND tp.status IN ('fechado_gestor','disponivel_contabilidade')
      AND (tp.period_year, tp.period_month) IN (
        (extract(year FROM (_at - interval '14 hours') AT TIME ZONE 'UTC')::int,
         extract(month FROM (_at - interval '14 hours') AT TIME ZONE 'UTC')::int),
        (extract(year FROM (_at + interval '14 hours') AT TIME ZONE 'UTC')::int,
         extract(month FROM (_at + interval '14 hours') AT TIME ZONE 'UTC')::int))
  )
$f$;
-- Só usada dentro das funções do gestor (não fica exposta à API).
REVOKE ALL ON FUNCTION public.punch_period_is_closed(uuid,uuid,timestamptz) FROM PUBLIC, anon, authenticated;

-- 2) Anular (devolver para refazer) — versão existente + trava + pausa no histórico.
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

  IF public.punch_period_is_closed(v_old.company_id, v_old.user_id, v_old.started_at) THEN
    RAISE EXCEPTION 'A folha deste mês já está fechada: não é possível anular este ponto';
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
      'void_reason', jsonb_build_object('old', v_old.void_reason, 'new', v_reason),
      'paused_at', jsonb_build_object('old', v_old.paused_at, 'new', NULL),
      'resumed_at', jsonb_build_object('old', v_old.resumed_at, 'new', NULL),
      'task_status', jsonb_build_object('old',
        (SELECT t.status FROM public.tasks t WHERE t.id = v_old.task_id), 'new', NULL)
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

  -- Outros gestores (não quem anulou) e o funcionário: uma notificação cada.
  FOR v_mgr IN
    SELECT DISTINCT user_id
    FROM public.user_roles
    WHERE company_id = v_old.company_id
      AND role IN ('manager','owner')
      AND user_id <> v_uid
      AND user_id <> v_old.user_id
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

-- 3) Mover o ponto para a tarefa certa do mesmo funcionário.
CREATE FUNCTION public.punch_admin_move_to_task(_id uuid, _task_id uuid, _reason text)
RETURNS time_entries
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_reason text := NULLIF(btrim(COALESCE(_reason, '')), '');
  v_entry public.time_entries%ROWTYPE;
  v_new public.time_entries%ROWTYPE;
  v_old_task public.tasks%ROWTYPE;
  v_task public.tasks%ROWTYPE;
  v_when text;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Não autenticado'; END IF;
  IF v_reason IS NULL OR char_length(v_reason) < 5 THEN
    RAISE EXCEPTION 'Indique o motivo (pelo menos 5 caracteres)';
  END IF;

  SELECT * INTO v_entry FROM public.time_entries WHERE id = _id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Registro de ponto não encontrado'; END IF;
  IF NOT (public.is_super_admin(v_uid) OR public.is_company_manager(v_uid, v_entry.company_id)) THEN
    RAISE EXCEPTION 'Apenas gestor pode mover o ponto';
  END IF;
  IF v_entry.voided_at IS NOT NULL THEN RAISE EXCEPTION 'Este ponto está anulado: restaure-o antes de o mover'; END IF;
  IF v_entry.entry_kind <> 'work' THEN RAISE EXCEPTION 'Só um ponto de trabalho pode ser movido'; END IF;
  IF v_entry.ended_at IS NULL THEN RAISE EXCEPTION 'O ponto ainda está aberto: feche-o antes de o mover'; END IF;
  IF v_entry.task_id IS NOT DISTINCT FROM _task_id THEN RAISE EXCEPTION 'O ponto já está nesta tarefa'; END IF;
  IF public.punch_period_is_closed(v_entry.company_id, v_entry.user_id, v_entry.started_at) THEN
    RAISE EXCEPTION 'A folha deste mês já está fechada: não é possível mover este ponto';
  END IF;

  SELECT * INTO v_task FROM public.tasks WHERE id = _task_id FOR UPDATE;
  IF NOT FOUND OR v_task.company_id <> v_entry.company_id THEN RAISE EXCEPTION 'Tarefa não encontrada nesta empresa'; END IF;
  IF v_task.deleted_at IS NOT NULL THEN RAISE EXCEPTION 'A tarefa foi apagada'; END IF;
  IF v_task.assigned_to IS DISTINCT FROM v_entry.user_id THEN
    RAISE EXCEPTION 'A tarefa escolhida não é deste funcionário';
  END IF;
  IF v_task.status = 'cancelado' THEN RAISE EXCEPTION 'A tarefa escolhida está cancelada'; END IF;
  IF v_task.status = 'ausente' THEN
    RAISE EXCEPTION 'A tarefa escolhida está marcada como falta: retire a falta antes de mover o ponto';
  END IF;
  IF EXISTS (SELECT 1 FROM public.time_entries te
             WHERE te.task_id = _task_id AND te.user_id = v_entry.user_id
               AND te.voided_at IS NULL AND te.id <> _id) THEN
    RAISE EXCEPTION 'A tarefa escolhida já tem um ponto deste funcionário';
  END IF;

  IF v_entry.task_id IS NOT NULL THEN
    SELECT * INTO v_old_task FROM public.tasks WHERE id = v_entry.task_id FOR UPDATE;
  END IF;

  UPDATE public.time_entries
  SET task_id = _task_id,
      origin = CASE WHEN origin = 'employee_punch' THEN 'manager_correction' ELSE origin END,
      last_edited_by = v_uid,
      last_edited_at = now(),
      last_edit_reason = 'Ponto movido de tarefa: ' || v_reason,
      updated_at = now()
  WHERE id = _id
  RETURNING * INTO v_new;

  INSERT INTO public.time_entries_audit(time_entry_id, company_id, action, changed_by, reason, changes)
  VALUES (_id, v_entry.company_id, 'update', v_uid, v_reason,
    jsonb_build_object(
      'task_id', jsonb_build_object('old', v_entry.task_id, 'new', _task_id,
                                    'old_title', v_old_task.title, 'new_title', v_task.title),
      'origin', jsonb_build_object('old', v_entry.origin, 'new', v_new.origin)));

  -- Tarefa antiga sem nenhum ponto válido: volta a pendente (como na anulação).
  IF v_entry.task_id IS NOT NULL AND NOT EXISTS (
       SELECT 1 FROM public.time_entries te
       WHERE te.task_id = v_entry.task_id AND te.voided_at IS NULL) THEN
    UPDATE public.tasks
    SET status = CASE WHEN status IN ('em_andamento','concluido') THEN 'pendente'::public.task_status ELSE status END,
        started_at = CASE WHEN status IN ('em_andamento','concluido') THEN NULL ELSE started_at END,
        completed_at = CASE WHEN status = 'concluido' THEN NULL ELSE completed_at END,
        updated_at = now()
    WHERE id = v_entry.task_id;
  END IF;

  -- Tarefa nova: fica concluída com o horário real do ponto.
  IF v_task.status IN ('pendente','autorizado','em_andamento') THEN
    UPDATE public.tasks
    SET status = 'concluido'::public.task_status,
        started_at = v_entry.started_at,
        completed_at = v_entry.ended_at,
        updated_at = now()
    WHERE id = _task_id;
  END IF;

  v_when := to_char(v_entry.started_at AT TIME ZONE 'Europe/Brussels', 'DD/MM/YYYY HH24:MI');
  PERFORM public._notify(
    v_entry.company_id, v_entry.user_id, _task_id,
    'punch_adjusted', 'Ponto corrigido pelo gestor',
    'O seu ponto de ' || v_when || ' passou de "' || COALESCE(v_old_task.title, 'sem tarefa')
      || '" para "' || v_task.title || '". Motivo: ' || v_reason,
    'media',
    jsonb_build_object('time_entry_id', _id, 'moved_by', v_uid,
                       'old_task_id', v_entry.task_id, 'new_task_id', _task_id));

  RETURN v_new;
END;
$function$;

-- 4) Restaurar um ponto anulado (desfaz a anulação).
CREATE FUNCTION public.punch_admin_restore_void(_id uuid, _reason text)
RETURNS time_entries
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_reason text := NULLIF(btrim(COALESCE(_reason, '')), '');
  v_entry public.time_entries%ROWTYPE;
  v_new public.time_entries%ROWTYPE;
  v_ch jsonb;
  v_ended timestamptz;
  v_eff int;
  v_origin text;
  v_paused timestamptz;
  v_resumed timestamptz;
  v_when text;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Não autenticado'; END IF;
  IF v_reason IS NULL OR char_length(v_reason) < 5 THEN
    RAISE EXCEPTION 'Indique o motivo (pelo menos 5 caracteres)';
  END IF;

  SELECT * INTO v_entry FROM public.time_entries WHERE id = _id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Registro de ponto não encontrado'; END IF;
  IF NOT (public.is_super_admin(v_uid) OR public.is_company_manager(v_uid, v_entry.company_id)) THEN
    RAISE EXCEPTION 'Apenas gestor pode restaurar o ponto';
  END IF;
  IF v_entry.voided_at IS NULL THEN RAISE EXCEPTION 'Este ponto não está anulado'; END IF;
  IF public.punch_period_is_closed(v_entry.company_id, v_entry.user_id, v_entry.started_at) THEN
    RAISE EXCEPTION 'A folha deste mês já está fechada: não é possível restaurar este ponto';
  END IF;

  -- Valores de antes da anulação: o registo de anulação mais recente.
  SELECT a.changes INTO v_ch
  FROM public.time_entries_audit a
  WHERE a.time_entry_id = _id
    AND a.changes ? 'voided_at'
    AND (a.changes -> 'voided_at' ->> 'new') IS NOT NULL
  ORDER BY a.changed_at DESC
  LIMIT 1;
  IF v_ch IS NULL OR NOT (v_ch ? 'effective_minutes') THEN
    RAISE EXCEPTION 'Não encontrei no histórico os valores de antes da anulação: lance um ponto manual';
  END IF;

  v_ended := NULLIF(v_ch -> 'ended_at' ->> 'old', '')::timestamptz;
  v_eff := NULLIF(v_ch -> 'effective_minutes' ->> 'old', '')::int;
  v_origin := COALESCE(NULLIF(v_ch -> 'origin' ->> 'old', ''), 'employee_punch');
  v_paused := NULLIF(v_ch -> 'paused_at' ->> 'old', '')::timestamptz;
  v_resumed := NULLIF(v_ch -> 'resumed_at' ->> 'old', '')::timestamptz;
  IF v_origin = 'manager_voided' THEN v_origin := 'manager_correction'; END IF;

  IF v_ended IS NULL OR v_eff IS NULL THEN
    RAISE EXCEPTION 'O ponto anulado estava aberto: lance um ponto manual com o horário certo';
  END IF;
  IF v_entry.task_id IS NOT NULL AND EXISTS (
       SELECT 1 FROM public.time_entries te
       WHERE te.task_id = v_entry.task_id AND te.voided_at IS NULL AND te.id <> _id) THEN
    RAISE EXCEPTION 'A tarefa já tem um ponto novo: anule-o primeiro ou mantenha a anulação';
  END IF;
  IF EXISTS (
       SELECT 1 FROM public.time_entries te
       WHERE te.user_id = v_entry.user_id AND te.voided_at IS NULL AND te.id <> _id
         AND te.entry_kind = 'work'
         AND tstzrange(te.started_at, COALESCE(te.ended_at, 'infinity'::timestamptz), '[)')
             && tstzrange(v_entry.started_at, v_ended, '[)')) THEN
    RAISE EXCEPTION 'O horário deste ponto colide com outro ponto do funcionário';
  END IF;

  -- O trigger de pausas não pode descontar as pausas anteriores outra vez:
  -- o efetivo guardado já é o líquido.
  PERFORM set_config('omnibiz.skip_multi_pause', 'on', true);
  UPDATE public.time_entries
  SET ended_at = v_ended,
      effective_minutes = v_eff,
      paused_at = v_paused,
      resumed_at = v_resumed,
      origin = v_origin,
      voided_at = NULL,
      voided_by = NULL,
      void_reason = NULL,
      last_edited_by = v_uid,
      last_edited_at = now(),
      last_edit_reason = 'Anulação desfeita: ' || v_reason,
      updated_at = now()
  WHERE id = _id
  RETURNING * INTO v_new;
  PERFORM set_config('omnibiz.skip_multi_pause', '', true);

  IF v_paused IS NOT NULL AND NOT EXISTS (
       SELECT 1 FROM public.time_entry_pauses p WHERE p.time_entry_id = _id AND p.is_current) THEN
    INSERT INTO public.time_entry_pauses (time_entry_id, company_id, user_id, paused_at, resumed_at, is_current)
    VALUES (_id, v_entry.company_id, v_entry.user_id, v_paused, v_resumed, true);
  END IF;

  INSERT INTO public.time_entries_audit(time_entry_id, company_id, action, changed_by, reason, changes)
  VALUES (_id, v_entry.company_id, 'update', v_uid, v_reason,
    jsonb_build_object(
      'restored', jsonb_build_object('old', false, 'new', true),
      'voided_at', jsonb_build_object('old', v_entry.voided_at, 'new', NULL),
      'void_reason', jsonb_build_object('old', v_entry.void_reason, 'new', NULL),
      'ended_at', jsonb_build_object('old', v_entry.ended_at, 'new', v_ended),
      'effective_minutes', jsonb_build_object('old', v_entry.effective_minutes, 'new', v_eff),
      'origin', jsonb_build_object('old', v_entry.origin, 'new', v_origin)));

  IF v_entry.task_id IS NOT NULL THEN
    UPDATE public.tasks
    SET status = 'concluido'::public.task_status,
        started_at = v_entry.started_at,
        completed_at = v_ended,
        updated_at = now()
    WHERE id = v_entry.task_id
      AND status IN ('pendente','autorizado','em_andamento');
  END IF;

  v_when := to_char(v_entry.started_at AT TIME ZONE 'Europe/Brussels', 'DD/MM/YYYY HH24:MI');
  PERFORM public._notify(
    v_entry.company_id, v_entry.user_id, v_entry.task_id,
    'punch_adjusted', 'Ponto restaurado pelo gestor',
    'O seu ponto de ' || v_when || ' voltou a contar. Motivo: ' || v_reason,
    'media',
    jsonb_build_object('time_entry_id', _id, 'restored_by', v_uid));

  RETURN v_new;
END;
$function$;

REVOKE ALL ON FUNCTION public.punch_admin_move_to_task(uuid,uuid,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.punch_admin_restore_void(uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.punch_admin_move_to_task(uuid,uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.punch_admin_restore_void(uuid,text) TO authenticated;

COMMIT;
