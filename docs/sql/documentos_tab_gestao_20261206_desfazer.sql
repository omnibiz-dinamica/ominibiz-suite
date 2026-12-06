-- OmniBiz · DESFAZER documentos_tab_gestao_20261206_aplicar.sql
-- Repõe as 2 funções como estavam (com tab = 'documentos', que a regra do banco recusa).
BEGIN;
DO $restore$
DECLARE b record; n int := 0;
BEGIN
  FOR b IN SELECT def FROM public._omnibiz_fn_backup WHERE tag = 'documentos_tab_gestao_20261206' LOOP
    EXECUTE b.def; n := n + 1;
  END LOOP;
  IF n <> 2 THEN
    RAISE EXCEPTION 'PARAR: não encontrei a cópia das 2 funções. Nada foi alterado.';
  END IF;
END
$restore$;
REVOKE ALL ON FUNCTION public._employee_document_event(public.employee_documents, text, text, jsonb) FROM PUBLIC, anon, authenticated;
DELETE FROM public._omnibiz_fn_backup WHERE tag = 'documentos_tab_gestao_20261206';
COMMIT;
