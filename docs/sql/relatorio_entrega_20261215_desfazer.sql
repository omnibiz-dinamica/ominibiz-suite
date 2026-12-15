-- =====================================================================
-- OmniBiz · 15/12/2026 — DESFAZ relatorio_entrega_20261215_aplicar.sql
-- Apaga a tabela task_delivery_reports (e TODOS os relatórios), as funções,
-- as políticas de storage, o bucket task-delivery e as colunas
-- delivery_report_required de clients e tasks.
-- PARA se o bucket ainda tiver ficheiros: apague-os primeiro no Storage
-- (não se apagam ficheiros por SQL).
-- =====================================================================
BEGIN;

DO $guard$
BEGIN
  IF to_regclass('public.task_delivery_reports') IS NULL THEN
    RAISE EXCEPTION 'PARAR: o relatório de entrega não está aplicado. Nada foi alterado.';
  END IF;
  IF EXISTS (SELECT 1 FROM storage.objects WHERE bucket_id = 'task-delivery') THEN
    RAISE EXCEPTION 'PARAR: o bucket task-delivery ainda tem % ficheiros. Apague-os no Storage antes de desfazer. Nada foi alterado.',
      (SELECT count(*) FROM storage.objects WHERE bucket_id = 'task-delivery');
  END IF;
END
$guard$;

DROP POLICY IF EXISTS "task-delivery read" ON storage.objects;
DROP POLICY IF EXISTS "task-delivery insert" ON storage.objects;
DROP POLICY IF EXISTS "task-delivery delete" ON storage.objects;
DELETE FROM storage.buckets WHERE id = 'task-delivery';

DROP FUNCTION public.task_delivery_status(uuid[]);
DROP TABLE public.task_delivery_reports;
DROP FUNCTION public.task_delivery_reports_fill();
DROP FUNCTION public.task_delivery_reports_audit();
DROP FUNCTION public.task_delivery_can_write(uuid,uuid);
DROP FUNCTION public.task_delivery_can_access(uuid,uuid);
DROP FUNCTION public._try_uuid(text);

ALTER TABLE public.tasks DROP COLUMN delivery_report_required;
ALTER TABLE public.clients DROP COLUMN delivery_report_required;

COMMIT;

SELECT to_regclass('public.task_delivery_reports') IS NULL AS removido;
