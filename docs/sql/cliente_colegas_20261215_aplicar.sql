-- =====================================================================
-- OmniBiz · 15/12/2026 — Trocar o cliente também nos colegas da mesma tarefa
--
-- Cada funcionário tem a sua linha em tasks; numa tarefa de equipa as linhas
-- partilham task_group_id e o dia. Até hoje, trocar o cliente numa linha só
-- mudava essa linha (o gestor tinha de editar uma a uma).
--
-- public.task_group_set_client(tarefa, cliente): só gestão/owner da empresa
-- ou Super Admin. Muda cliente e título (= nome do cliente) nos COLEGAS do
-- mesmo task_group_id e do MESMO dia (recurrence_date, ou a data de
-- scheduled_for). Nunca mexe na série nem noutros dias. Ignora canceladas e
-- apagadas. Recalcula o valor dos pontos já fechados dessas tarefas e deixa
-- registo no histórico de cada ponto. A app pede confirmação antes.
--
-- Não altera dados ao aplicar. Desfazer: cliente_colegas_20261215_desfazer.sql
-- =====================================================================
BEGIN;

DO $guard$
BEGIN
  IF to_regprocedure('public.task_group_set_client(uuid,uuid)') IS NOT NULL THEN
    RAISE EXCEPTION 'PARAR: task_group_set_client já existe. Nada foi alterado.';
  END IF;
  IF to_regprocedure('public.calculate_time_entry_value(uuid)') IS NULL
     OR to_regprocedure('public.is_company_manager(uuid,uuid)') IS NULL
     OR to_regprocedure('public.is_super_admin(uuid)') IS NULL THEN
    RAISE EXCEPTION 'PARAR: faltam funções esperadas. Nada foi alterado.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_schema = 'public' AND table_name = 'tasks' AND column_name = 'task_group_id')
     OR to_regclass('public.time_entries_audit') IS NULL THEN
    RAISE EXCEPTION 'PARAR: falta tasks.task_group_id ou time_entries_audit. Nada foi alterado.';
  END IF;
END
$guard$;

CREATE FUNCTION public.task_group_set_client(_task_id uuid, _client_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  t public.tasks%ROWTYPE;
  v_day date;
  v_name text;
  v_ids uuid[];
  r record;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Não autenticado'; END IF;
  SELECT * INTO t FROM public.tasks WHERE id = _task_id;
  IF NOT FOUND OR t.deleted_at IS NOT NULL THEN RAISE EXCEPTION 'Tarefa não encontrada'; END IF;
  IF NOT (public.is_super_admin(v_uid) OR public.is_company_manager(v_uid, t.company_id)) THEN
    RAISE EXCEPTION 'Apenas gestor pode alterar o cliente dos colegas';
  END IF;
  SELECT c.name INTO v_name FROM public.clients c WHERE c.id = _client_id AND c.company_id = t.company_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Cliente não encontrado nesta empresa'; END IF;
  IF t.task_group_id IS NULL THEN
    RETURN jsonb_build_object('updated', 0, 'task_ids', '[]'::jsonb);
  END IF;

  v_day := COALESCE(t.recurrence_date, (t.scheduled_for AT TIME ZONE 'UTC')::date);

  WITH upd AS (
    UPDATE public.tasks x
    SET client_id = _client_id,
        title = v_name
    WHERE x.company_id = t.company_id
      AND x.task_group_id = t.task_group_id
      AND x.id <> t.id
      AND x.deleted_at IS NULL
      AND x.status <> 'cancelado'
      AND COALESCE(x.recurrence_date, (x.scheduled_for AT TIME ZONE 'UTC')::date) = v_day
      AND x.client_id IS DISTINCT FROM _client_id
    RETURNING x.id
  )
  SELECT coalesce(array_agg(id), '{}') INTO v_ids FROM upd;

  FOR r IN
    SELECT te.id, te.ended_at, te.effective_minutes
    FROM public.time_entries te
    WHERE te.task_id = ANY(v_ids) AND te.voided_at IS NULL
  LOOP
    IF r.ended_at IS NOT NULL AND r.effective_minutes IS NOT NULL THEN
      PERFORM public.calculate_time_entry_value(r.id);
    END IF;
    INSERT INTO public.time_entries_audit (time_entry_id, company_id, action, changed_by, reason, changes)
    VALUES (r.id, t.company_id, 'update', v_uid, 'Cliente alterado na tarefa da equipa',
            jsonb_build_object('client', jsonb_build_object('new', v_name, 'new_id', _client_id,
                                                            'from_task_id', t.id)));
  END LOOP;

  RETURN jsonb_build_object('updated', coalesce(array_length(v_ids, 1), 0), 'task_ids', to_jsonb(v_ids));
END;
$function$;

REVOKE ALL ON FUNCTION public.task_group_set_client(uuid,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.task_group_set_client(uuid,uuid) TO authenticated;

COMMIT;

SELECT to_regprocedure('public.task_group_set_client(uuid,uuid)') IS NOT NULL AS funcao_criada;
