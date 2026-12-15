-- =====================================================================
-- OmniBiz · 15/12/2026 — DESFAZ cliente_colegas_20261215_aplicar.sql
-- Apaga a função task_group_set_client. Os clientes já trocados com ela
-- ficam como estão (é uma correção de dados feita pelo gestor).
-- =====================================================================
BEGIN;

DO $guard$
BEGIN
  IF to_regprocedure('public.task_group_set_client(uuid,uuid)') IS NULL THEN
    RAISE EXCEPTION 'PARAR: task_group_set_client não existe. Nada foi alterado.';
  END IF;
END
$guard$;

DROP FUNCTION public.task_group_set_client(uuid,uuid);

COMMIT;
