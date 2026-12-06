-- OmniBiz · DESFAZER documentos_caducar_20261206_aplicar.sql (SUP-2026-000355)
-- Repõe notify_document_expiries, employee_documents_before e employee_documents_audit
-- tal como estavam, apaga as funções novas e as colunas de renovação/envio.
-- Não apaga: avisos já enviados, anexos que os colaboradores enviaram (ficam nos
-- Anexos da ficha), eventos no Histórico, nem os 3 tipos de aviso novos (o
-- PostgreSQL não permite apagar valores de um enum; ficam sem uso).
BEGIN;
DO $guard$
BEGIN
  IF (SELECT count(*) FROM public._omnibiz_fn_backup WHERE tag = 'documentos_caducar_20261206') <> 3 THEN
    RAISE EXCEPTION 'PARAR: não encontrei a cópia das 3 funções (o aplicar não correu?). Nada foi alterado.';
  END IF;
END
$guard$;

DROP FUNCTION IF EXISTS public.employee_document_submit(uuid, text, text, text, bigint, text);
DROP FUNCTION IF EXISTS public.employee_document_renew(uuid, text, date, date, text);
DROP FUNCTION IF EXISTS public.employee_document_request_renewal(uuid, text, boolean);
DROP FUNCTION IF EXISTS public._employee_document_event(public.employee_documents, text, text, jsonb);
DROP FUNCTION IF EXISTS public._employee_document_label(text, text);

DO $restore$
DECLARE b record;
BEGIN
  FOR b IN SELECT def FROM public._omnibiz_fn_backup WHERE tag = 'documentos_caducar_20261206' LOOP
    EXECUTE b.def;
  END LOOP;
END
$restore$;
GRANT EXECUTE ON FUNCTION public.notify_document_expiries() TO authenticated, service_role;

ALTER TABLE public.employee_documents
  DROP COLUMN IF EXISTS renewal_requested_at,
  DROP COLUMN IF EXISTS renewal_requested_by,
  DROP COLUMN IF EXISTS renewal_note,
  DROP COLUMN IF EXISTS submitted_at,
  DROP COLUMN IF EXISTS submitted_attachment_id,
  DROP COLUMN IF EXISTS submitted_note;

DELETE FROM public._omnibiz_fn_backup WHERE tag = 'documentos_caducar_20261206';
COMMIT;

SELECT jsonb_build_object(
  'funcoes_novas_apagadas', to_regprocedure('public.employee_document_submit(uuid,text,text,text,bigint,text)') IS NULL,
  'tarefa_diaria_reposta', position('employee_documents' IN pg_get_functiondef('public.notify_document_expiries()'::regprocedure)) = 0,
  'colunas_apagadas', NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public'
                                   AND table_name = 'employee_documents' AND column_name = 'renewal_requested_at')
)::text AS resultado;
