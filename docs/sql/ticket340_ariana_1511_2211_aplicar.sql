-- OmniBiz · 29/11/2026 — Ticket 340 (Ariana, Truckstop)
-- O ponto de 16/11 00:00–03:38 (218 min) foi batido na tarefa de 22/11 23:30
-- em vez da de 15/11 23:30. Resultado: 15/11 ficou "ausente" e 22/11 "concluída".
--   1. o ponto passa para a tarefa de 15/11 (horas ficam iguais);
--   2. a tarefa de 15/11 fica concluída com as horas do ponto;
--   3. a tarefa de 22/11 volta a pendente (sem início/fim), à espera das horas reais.
-- Desfazer: ticket340_ariana_1511_2211_desfazer.sql
BEGIN;

DO $guard$
DECLARE v_te public.time_entries%ROWTYPE; v_t15 public.tasks%ROWTYPE; v_t22 public.tasks%ROWTYPE;
BEGIN
  IF to_regclass('public._bkp_ticket340_20261129') IS NOT NULL THEN
    RAISE EXCEPTION 'PARAR: já foi aplicado (backup existe). Nada foi alterado.';
  END IF;
  SELECT * INTO v_te FROM public.time_entries WHERE id = '3c9a9984-9747-42b2-9403-fa6bc333019a';
  IF NOT FOUND OR v_te.task_id <> 'd34938df-b27a-4ed1-8b3a-bc32bb5903fa' OR v_te.voided_at IS NOT NULL
     OR v_te.ended_at IS NULL OR v_te.effective_minutes <> 218 THEN
    RAISE EXCEPTION 'PARAR: o ponto de 16/11 mudou desde a consulta. Nada foi alterado.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = v_te.user_id AND full_name ILIKE 'ariana%') THEN
    RAISE EXCEPTION 'PARAR: o ponto não é da Ariana. Nada foi alterado.';
  END IF;
  SELECT * INTO v_t15 FROM public.tasks WHERE id = 'd3219231-d3ce-4a31-9374-b61eb3943a69';
  IF NOT FOUND OR v_t15.assigned_to <> v_te.user_id OR v_t15.deleted_at IS NOT NULL OR v_t15.status <> 'ausente' THEN
    RAISE EXCEPTION 'PARAR: a tarefa de 15/11 23:30 não está "ausente" para a Ariana. Nada foi alterado.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.time_entries WHERE task_id = v_t15.id AND voided_at IS NULL) THEN
    RAISE EXCEPTION 'PARAR: a tarefa de 15/11 já tem ponto. Nada foi alterado.';
  END IF;
  SELECT * INTO v_t22 FROM public.tasks WHERE id = 'd34938df-b27a-4ed1-8b3a-bc32bb5903fa';
  IF NOT FOUND OR v_t22.assigned_to <> v_te.user_id OR v_t22.status <> 'concluido' THEN
    RAISE EXCEPTION 'PARAR: a tarefa de 22/11 23:30 não está concluída. Nada foi alterado.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.time_entries WHERE task_id = v_t22.id AND voided_at IS NULL AND id <> v_te.id) THEN
    RAISE EXCEPTION 'PARAR: a tarefa de 22/11 tem outro ponto. Nada foi alterado.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.timesheet_periods
             WHERE employee_id = v_te.user_id AND company_id = v_te.company_id
               AND period_year = 2026 AND period_month = 11
               AND status NOT IN ('em_aberto', 'aguardando_funcionario', 'aguardando_correcao')) THEN
    RAISE EXCEPTION 'PARAR: a folha de novembro da Ariana já foi assinada ou fechada. Nada foi alterado.';
  END IF;
END
$guard$;

CREATE TABLE public._bkp_ticket340_20261129 AS
  SELECT 'time_entry'::text AS kind, to_jsonb(te.*) AS row FROM public.time_entries te
   WHERE te.id = '3c9a9984-9747-42b2-9403-fa6bc333019a'
  UNION ALL
  SELECT 'task', to_jsonb(t.*) FROM public.tasks t
   WHERE t.id IN ('d3219231-d3ce-4a31-9374-b61eb3943a69', 'd34938df-b27a-4ed1-8b3a-bc32bb5903fa');
ALTER TABLE public._bkp_ticket340_20261129 ENABLE ROW LEVEL SECURITY;

-- 1. Ponto para a tarefa de 15/11
UPDATE public.time_entries SET
  task_id = 'd3219231-d3ce-4a31-9374-b61eb3943a69',
  origin = 'manager_correction',
  last_edited_by = (SELECT user_id FROM public.user_roles WHERE role = 'super_admin' ORDER BY created_at LIMIT 1),
  last_edited_at = now(),
  last_edit_reason = 'Correcao ticket 340: ponto de 16/11 batido na tarefa de 22/11 por engano; pertence a tarefa de 15/11 23:30',
  updated_at = now()
WHERE id = '3c9a9984-9747-42b2-9403-fa6bc333019a';

INSERT INTO public.time_entries_audit (time_entry_id, company_id, action, changed_by, reason, changes)
SELECT te.id, te.company_id, 'update', te.last_edited_by, te.last_edit_reason,
       jsonb_build_object('task_id', jsonb_build_object('old', b.row->'task_id', 'new', te.task_id))
FROM public.time_entries te
JOIN public._bkp_ticket340_20261129 b ON b.kind = 'time_entry' AND (b.row->>'id')::uuid = te.id;

-- 2. Tarefa de 15/11: concluída com as horas do ponto
UPDATE public.tasks t SET status = 'concluido', started_at = te.started_at, completed_at = te.ended_at, updated_at = now()
FROM public.time_entries te
WHERE te.id = '3c9a9984-9747-42b2-9403-fa6bc333019a' AND t.id = 'd3219231-d3ce-4a31-9374-b61eb3943a69';

-- 3. Tarefa de 22/11: volta a pendente
UPDATE public.tasks SET status = 'pendente', started_at = NULL, completed_at = NULL, updated_at = now()
WHERE id = 'd34938df-b27a-4ed1-8b3a-bc32bb5903fa';

SELECT t.recurrence_date AS dia, to_char(t.scheduled_for AT TIME ZONE 'UTC','HH24:MI') AS hora, t.status::text,
       to_char(te.started_at AT TIME ZONE 'Europe/Brussels','DD/MM HH24:MI') AS ponto_inicio,
       to_char(te.ended_at AT TIME ZONE 'Europe/Brussels','DD/MM HH24:MI') AS ponto_fim, te.effective_minutes
FROM public.tasks t
LEFT JOIN public.time_entries te ON te.task_id = t.id AND te.voided_at IS NULL
WHERE t.id IN ('d3219231-d3ce-4a31-9374-b61eb3943a69', 'd34938df-b27a-4ed1-8b3a-bc32bb5903fa')
ORDER BY 1;

COMMIT;
