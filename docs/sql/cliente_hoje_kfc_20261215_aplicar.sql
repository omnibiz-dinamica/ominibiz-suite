-- =====================================================================
-- OmniBiz · 15/12/2026 — Correção de dados pedida pelo Eduardo
-- Grupo V-clean, série "Coifa Alemanha" (13–17/12): só as 2 tarefas de HOJE
-- (15/12, 23:00 — Eduardo R S Junior e Jean Carlo Silva Lopes) passam para o
-- cliente "KFC Marie-Prob". 16/12, 17/12 e a série ficam como estão.
-- Ambas estão pendentes e sem pontos. Desfazer: cliente_hoje_kfc_20261215_desfazer.sql
-- =====================================================================
BEGIN;

DO $guard$
DECLARE
  c int;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.clients
                 WHERE id = '527a0bbc-2b97-43de-a427-5f0491302e0d'
                   AND company_id = '7b79e6a5-5b78-4a34-ae0a-b5808c724e6c'
                   AND name = 'KFC Marie-Prob') THEN
    RAISE EXCEPTION 'PARAR: cliente KFC Marie-Prob não encontrado na empresa. Nada foi alterado.';
  END IF;
  SELECT count(*) INTO c FROM public.tasks
  WHERE id IN ('3c68836c-411a-4d15-8da1-f5ec8a000c98', '67765197-a82d-4d97-a442-4a26f7ff38e6')
    AND company_id = '7b79e6a5-5b78-4a34-ae0a-b5808c724e6c'
    AND task_group_id = '31cb048b-134f-4275-91e1-56a614c07771'
    AND recurrence_date = DATE '2026-12-15'
    AND client_id = '236a1aef-f91b-4a81-8f54-1b9ef000cf79'
    AND status = 'pendente'
    AND deleted_at IS NULL;
  IF c <> 2 THEN
    RAISE EXCEPTION 'PARAR: esperava 2 tarefas de 15/12 ainda pendentes com Coifa Alemanha; encontrei %. Nada foi alterado.', c;
  END IF;
  IF EXISTS (SELECT 1 FROM public.time_entries
             WHERE task_id IN ('3c68836c-411a-4d15-8da1-f5ec8a000c98', '67765197-a82d-4d97-a442-4a26f7ff38e6')
               AND voided_at IS NULL) THEN
    RAISE EXCEPTION 'PARAR: já há ponto batido nestas tarefas; troque o cliente pela app. Nada foi alterado.';
  END IF;
END
$guard$;

UPDATE public.tasks
SET client_id = '527a0bbc-2b97-43de-a427-5f0491302e0d',
    title = 'KFC Marie-Prob'
WHERE id IN ('3c68836c-411a-4d15-8da1-f5ec8a000c98', '67765197-a82d-4d97-a442-4a26f7ff38e6');

COMMIT;

SELECT t.id, p.full_name AS funcionario, t.title, c.name AS cliente, t.status, t.recurrence_date
FROM public.tasks t
LEFT JOIN public.profiles p ON p.id = t.assigned_to
LEFT JOIN public.clients c ON c.id = t.client_id
WHERE t.task_group_id = '31cb048b-134f-4275-91e1-56a614c07771'
  AND t.recurrence_date >= DATE '2026-12-14'
ORDER BY t.recurrence_date, p.full_name;
