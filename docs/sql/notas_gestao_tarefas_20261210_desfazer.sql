-- OmniBiz · DESFAZER notas_gestao_tarefas_20261210_aplicar.sql (SUP-2026-000350)
-- ATENÇÃO: apaga a tabela e TODAS as notas da gestão escritas nas tarefas.
-- Os eventos no histórico da tarefa (activity_events) ficam.
BEGIN;
DO $guard$
BEGIN
  IF to_regclass('public.task_manager_notes') IS NULL THEN
    RAISE EXCEPTION 'PARAR: public.task_manager_notes não existe (o aplicar não correu?). Nada foi alterado.';
  END IF;
END
$guard$;
DROP TABLE public.task_manager_notes;
DROP FUNCTION IF EXISTS public.task_manager_notes_audit();
DROP FUNCTION IF EXISTS public.task_manager_notes_fill();
COMMIT;
SELECT jsonb_build_object('tabela_apagada', to_regclass('public.task_manager_notes') IS NULL)::text AS resultado;
