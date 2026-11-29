-- OmniBiz · 29/11/2026 — Ticket 340, parte 2: ponto da Ariana em 22/11 (Truckstop)
-- Cria o ponto 22/11 23:00 – 23/11 02:30 (210 min) como "Manual (gestor)" na
-- tarefa de 22/11 23:30 e conclui a tarefa. Requer a parte 1 já aplicada.
-- Desfazer: ticket340_ariana_2211_ponto_desfazer.sql
BEGIN;

DO $guard$
DECLARE v_t22 public.tasks%ROWTYPE;
BEGIN
  IF to_regclass('public._bkp_ticket340_20261129') IS NULL THEN
    RAISE EXCEPTION 'PARAR: rode primeiro a parte 1 (ticket340_ariana_1511_2211_aplicar). Nada foi alterado.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.time_entries WHERE last_edit_reason LIKE 'Correcao ticket 340 parte 2:%') THEN
    RAISE EXCEPTION 'PARAR: a parte 2 já foi aplicada. Nada foi alterado.';
  END IF;
  SELECT * INTO v_t22 FROM public.tasks WHERE id = 'd34938df-b27a-4ed1-8b3a-bc32bb5903fa';
  IF NOT FOUND OR v_t22.deleted_at IS NOT NULL OR v_t22.status <> 'pendente'
     OR NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = v_t22.assigned_to AND full_name ILIKE 'ariana%') THEN
    RAISE EXCEPTION 'PARAR: a tarefa de 22/11 23:30 não está pendente para a Ariana. Nada foi alterado.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.time_entries WHERE task_id = v_t22.id AND voided_at IS NULL) THEN
    RAISE EXCEPTION 'PARAR: a tarefa de 22/11 já tem ponto. Nada foi alterado.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.time_entries
             WHERE user_id = v_t22.assigned_to AND voided_at IS NULL
               AND started_at < '2026-11-23 02:30:00+01' AND COALESCE(ended_at, now()) > '2026-11-22 23:00:00+01') THEN
    RAISE EXCEPTION 'PARAR: a Ariana já tem um ponto que se sobrepõe a 22/11 23:00–02:30. Nada foi alterado.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.timesheet_periods
             WHERE employee_id = v_t22.assigned_to AND company_id = v_t22.company_id
               AND period_year = 2026 AND period_month = 11
               AND status NOT IN ('em_aberto', 'aguardando_funcionario', 'aguardando_correcao')) THEN
    RAISE EXCEPTION 'PARAR: a folha de novembro da Ariana já foi assinada ou fechada. Nada foi alterado.';
  END IF;
END
$guard$;

INSERT INTO public.time_entries (
  company_id, task_id, user_id, started_at, ended_at, effective_minutes,
  origin, created_by, last_edited_by, last_edited_at, last_edit_reason)
SELECT t.company_id, t.id, t.assigned_to, '2026-11-22 23:00:00+01', '2026-11-23 02:30:00+01', 210,
       'manager_manual', sa.user_id, sa.user_id, now(),
       'Correcao ticket 340 parte 2: tarefa de 22/11 estava concluida por engano e a Ariana nao conseguiu picar; turno real 22/11 23:00 a 23/11 02:30'
FROM public.tasks t
CROSS JOIN (SELECT user_id FROM public.user_roles WHERE role = 'super_admin' ORDER BY created_at LIMIT 1) sa
WHERE t.id = 'd34938df-b27a-4ed1-8b3a-bc32bb5903fa';

INSERT INTO public.time_entries_audit (time_entry_id, company_id, action, changed_by, reason, changes)
SELECT te.id, te.company_id, 'create', te.created_by, te.last_edit_reason,
       jsonb_build_object('task_id', te.task_id, 'started_at', te.started_at, 'ended_at', te.ended_at,
                          'effective_minutes', te.effective_minutes, 'origin', te.origin)
FROM public.time_entries te
WHERE te.last_edit_reason LIKE 'Correcao ticket 340 parte 2:%';

UPDATE public.tasks SET status = 'concluido',
  started_at = '2026-11-22 23:00:00+01', completed_at = '2026-11-23 02:30:00+01', updated_at = now()
WHERE id = 'd34938df-b27a-4ed1-8b3a-bc32bb5903fa';

SELECT t.recurrence_date AS dia, t.status::text,
       to_char(te.started_at AT TIME ZONE 'Europe/Brussels','DD/MM HH24:MI') AS ponto_inicio,
       to_char(te.ended_at AT TIME ZONE 'Europe/Brussels','DD/MM HH24:MI') AS ponto_fim,
       te.effective_minutes, te.origin
FROM public.tasks t
JOIN public.time_entries te ON te.task_id = t.id AND te.voided_at IS NULL
WHERE t.id = 'd34938df-b27a-4ed1-8b3a-bc32bb5903fa';

COMMIT;
