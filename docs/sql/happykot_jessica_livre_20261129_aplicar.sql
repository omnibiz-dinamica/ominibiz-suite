-- OmniBiz · 29/11/2026 — Tarefas HappyKot da Jessica: tudo "Livre / Manual"
-- Tira a etiqueta Klein/Grote (schedule_name) das tarefas e das recorrências.
-- Horários NÃO mudam (as regras de horário por semana ficam iguais, só sem nome).
-- Desfazer: happykot_jessica_livre_20261129_desfazer.sql
BEGIN;

DO $guard$
DECLARE v_n int;
BEGIN
  IF to_regclass('public._bkp_happykot_livre_20261129') IS NOT NULL THEN
    RAISE EXCEPTION 'PARAR: já foi aplicado (backup existe). Nada foi alterado.';
  END IF;
  SELECT count(*) INTO v_n FROM public.profiles WHERE full_name ILIKE 'jessica%';
  IF v_n <> 1 THEN
    RAISE EXCEPTION 'PARAR: encontrei % perfis "Jessica" (esperava 1). Nada foi alterado.', v_n;
  END IF;
  SELECT count(*) INTO v_n FROM public.clients WHERE name ILIKE '%happy%kot%';
  IF v_n = 0 THEN
    RAISE EXCEPTION 'PARAR: nenhum cliente HappyKot encontrado. Nada foi alterado.';
  END IF;
END
$guard$;

CREATE TABLE public._bkp_happykot_livre_20261129 AS
  SELECT 'task'::text AS kind, t.id, t.schedule_name, NULL::jsonb AS schedule_rules
  FROM public.tasks t
  JOIN public.clients c ON c.id = t.client_id AND c.name ILIKE '%happy%kot%'
  WHERE t.assigned_to = (SELECT id FROM public.profiles WHERE full_name ILIKE 'jessica%')
    AND t.deleted_at IS NULL AND t.schedule_name IS NOT NULL
  UNION ALL
  SELECT 'recurrence', r.id, r.schedule_name, r.schedule_rules
  FROM public.task_recurrences r
  JOIN public.clients c ON c.id = r.client_id AND c.name ILIKE '%happy%kot%'
  WHERE r.assigned_to = (SELECT id FROM public.profiles WHERE full_name ILIKE 'jessica%')
    AND (r.schedule_name IS NOT NULL
         OR (jsonb_typeof(r.schedule_rules) = 'array'
             AND EXISTS (SELECT 1 FROM jsonb_array_elements(r.schedule_rules) e WHERE e ? 'schedule_name')));
ALTER TABLE public._bkp_happykot_livre_20261129 ENABLE ROW LEVEL SECURITY;

-- Tarefas: sem etiqueta
UPDATE public.tasks t SET schedule_name = NULL, updated_at = now()
FROM public._bkp_happykot_livre_20261129 b
WHERE b.kind = 'task' AND t.id = b.id;

-- Recorrências: sem etiqueta (e sem etiqueta dentro das regras; horários ficam)
UPDATE public.task_recurrences r SET
  schedule_name = NULL,
  schedule_rules = CASE WHEN jsonb_typeof(r.schedule_rules) = 'array'
    THEN (SELECT COALESCE(jsonb_agg(e - 'schedule_name'), '[]'::jsonb) FROM jsonb_array_elements(r.schedule_rules) e)
    ELSE r.schedule_rules END,
  updated_at = now()
FROM public._bkp_happykot_livre_20261129 b
WHERE b.kind = 'recurrence' AND r.id = b.id;

-- Resultado: quantas mudaram e se ainda sobra alguma etiqueta (deve ser 0)
SELECT
  (SELECT count(*) FROM public._bkp_happykot_livre_20261129 WHERE kind = 'task') AS tarefas_alteradas,
  (SELECT count(*) FROM public._bkp_happykot_livre_20261129 WHERE kind = 'recurrence') AS recorrencias_alteradas,
  (SELECT count(*) FROM public.tasks t JOIN public.clients c ON c.id = t.client_id AND c.name ILIKE '%happy%kot%'
    WHERE t.assigned_to = (SELECT id FROM public.profiles WHERE full_name ILIKE 'jessica%')
      AND t.deleted_at IS NULL AND t.schedule_name IS NOT NULL) AS ainda_com_etiqueta;

COMMIT;
