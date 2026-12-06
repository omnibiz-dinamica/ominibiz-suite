-- OmniBiz · 06/12/2026 — DESFAZER documentos do colaborador com histórico (SUP-352)
-- Remove a tabela employee_documents (Limosa, outros documentos e histórico)
-- e os triggers. Os campos de documentos da ficha (profiles) NÃO são tocados.
-- ATENÇÃO: Limosas e "outros documentos" registados depois de aplicar perdem-se.
BEGIN;
DROP TRIGGER IF EXISTS trg_profiles_documents_history ON public.profiles;
DROP FUNCTION IF EXISTS public._profiles_documents_history();
DROP FUNCTION IF EXISTS public._employee_doc_from_profile(uuid, uuid, text, text, date, text, date);
DROP TABLE IF EXISTS public.employee_documents;
DROP FUNCTION IF EXISTS public.employee_documents_audit();
DROP FUNCTION IF EXISTS public.employee_documents_before();
COMMIT;
