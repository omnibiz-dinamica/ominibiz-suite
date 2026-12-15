-- =====================================================================
-- OmniBiz · 15/12/2026 — DESFAZ cliente_hoje_kfc_20261215_aplicar.sql
-- As 2 tarefas de 15/12 voltam a "Coifa Alemanha" (só se ainda estiverem
-- pendentes, com KFC Marie-Prob e sem ponto).
-- =====================================================================
BEGIN;

DO $guard$
DECLARE
  c int;
BEGIN
  SELECT count(*) INTO c FROM public.tasks
  WHERE id IN ('3c68836c-411a-4d15-8da1-f5ec8a000c98', '67765197-a82d-4d97-a442-4a26f7ff38e6')
    AND client_id = '527a0bbc-2b97-43de-a427-5f0491302e0d'
    AND status = 'pendente'
    AND deleted_at IS NULL;
  IF c <> 2 THEN
    RAISE EXCEPTION 'PARAR: as 2 tarefas já não estão pendentes com KFC Marie-Prob (%). Nada foi alterado.', c;
  END IF;
  IF EXISTS (SELECT 1 FROM public.time_entries
             WHERE task_id IN ('3c68836c-411a-4d15-8da1-f5ec8a000c98', '67765197-a82d-4d97-a442-4a26f7ff38e6')
               AND voided_at IS NULL) THEN
    RAISE EXCEPTION 'PARAR: já há ponto batido nestas tarefas. Nada foi alterado.';
  END IF;
END
$guard$;

UPDATE public.tasks
SET client_id = '236a1aef-f91b-4a81-8f54-1b9ef000cf79',
    title = 'Coifa Alemanha'
WHERE id IN ('3c68836c-411a-4d15-8da1-f5ec8a000c98', '67765197-a82d-4d97-a442-4a26f7ff38e6');

COMMIT;
