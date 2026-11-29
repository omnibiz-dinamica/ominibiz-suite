-- OmniBiz · 29/11/2026 — DESFAZER: volta as etiquetas Klein/Grote como estavam
BEGIN;
DO $guard$ BEGIN
  IF to_regclass('public._bkp_happykot_livre_20261129') IS NULL THEN
    RAISE EXCEPTION 'PARAR: backup não encontrado. Nada foi alterado.';
  END IF;
END $guard$;
UPDATE public.tasks t SET schedule_name = b.schedule_name, updated_at = now()
FROM public._bkp_happykot_livre_20261129 b WHERE b.kind = 'task' AND t.id = b.id;
UPDATE public.task_recurrences r SET schedule_name = b.schedule_name, schedule_rules = b.schedule_rules, updated_at = now()
FROM public._bkp_happykot_livre_20261129 b WHERE b.kind = 'recurrence' AND r.id = b.id;
DROP TABLE public._bkp_happykot_livre_20261129;
COMMIT;
