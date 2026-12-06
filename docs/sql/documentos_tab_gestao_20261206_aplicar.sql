-- =====================================================================
-- OmniBiz · 06/12/2026 — CORREÇÃO dos documentos do colaborador (SUP-352/355)
-- A tabela activity_events só aceita tab = 'gestao' ou 'execucao'
-- (regra activity_events_tab_check). As funções do SUP-352/355 gravavam
-- tab = 'documentos', o que faria FALHAR: adicionar/cancelar Limosa ou
-- outro documento, pedir renovação, renovar e o envio pelo colaborador.
-- Esta correção só troca 'documentos' por 'gestao' (como o resto da ficha).
-- Desfazer: documentos_tab_gestao_20261206_desfazer.sql
-- =====================================================================
BEGIN;

DO $guard$
BEGIN
  IF to_regprocedure('public._employee_document_event(public.employee_documents,text,text,jsonb)') IS NULL
     OR to_regprocedure('public.employee_documents_audit()') IS NULL THEN
    RAISE EXCEPTION 'PARAR: falta o SQL do SUP-355 (documentos_caducar). Nada foi alterado.';
  END IF;
  IF EXISTS (SELECT 1 FROM public._omnibiz_fn_backup WHERE tag = 'documentos_tab_gestao_20261206') THEN
    RAISE EXCEPTION 'PARAR: esta correção já foi aplicada. Nada foi alterado.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.activity_events'::regclass
                 AND conname = 'activity_events_tab_check' AND pg_get_constraintdef(oid) ILIKE '%''gestao''%') THEN
    RAISE EXCEPTION 'PARAR: a regra activity_events_tab_check não é a esperada. Nada foi alterado.';
  END IF;
END
$guard$;

INSERT INTO public._omnibiz_fn_backup (tag, fn, def, def_md5)
SELECT 'documentos_tab_gestao_20261206', f,
       pg_get_functiondef(f::regprocedure), md5(pg_get_functiondef(f::regprocedure))
FROM unnest(ARRAY['public.employee_documents_audit()',
                  'public._employee_document_event(public.employee_documents,text,text,jsonb)']) AS f;

CREATE OR REPLACE FUNCTION public.employee_documents_audit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $f$
DECLARE
  v_label text;
  v_action text;
  v_summary text;
  v_actor text;
BEGIN
  IF TG_OP = 'INSERT' AND NEW.source IN ('ficha','importado') THEN RETURN NEW; END IF;
  IF coalesce(current_setting('omnibiz.doc_from_profile', true), '') = '1' THEN RETURN NEW; END IF;
  IF coalesce(current_setting('omnibiz.doc_skip_audit', true), '') = '1' THEN RETURN NEW; END IF;
  v_label := CASE NEW.doc_type
    WHEN 'cc' THEN 'Cartão de Cidadão' WHEN 'tr' THEN 'Título de Residência'
    WHEN 'passport' THEN 'Passaporte' WHEN 'driver_license' THEN 'Carta de condução'
    WHEN 'a1' THEN 'A1' WHEN 'health_card' THEN 'Cartão de saúde'
    WHEN 'limosa' THEN 'Limosa' ELSE coalesce(NEW.doc_label, 'Outro documento') END;
  IF TG_OP = 'INSERT' THEN
    v_action := 'employee_document_added';
    v_summary := 'Documento registado: ' || v_label;
  ELSIF NEW.status = 'cancelado' AND OLD.status <> 'cancelado' THEN
    v_action := 'employee_document_cancelled';
    v_summary := 'Documento cancelado: ' || v_label || coalesce(' (' || NEW.cancel_reason || ')', '');
  ELSE
    v_action := 'employee_document_updated';
    v_summary := 'Documento alterado: ' || v_label;
  END IF;
  SELECT full_name INTO v_actor FROM public.profiles WHERE id = auth.uid();
  INSERT INTO public.activity_events (company_id, entity_type, entity_id, action, summary, tab, source,
                                      actor_id, actor_name, changes)
  VALUES (NEW.company_id, 'employee', NEW.profile_id, v_action, v_summary, 'gestao', 'user',
          auth.uid(), v_actor,
          jsonb_build_object('document_id', NEW.id, 'doc_type', NEW.doc_type, 'label', v_label,
                             'number_last4', right(coalesce(NEW.number, ''), 4),
                             'valid_from', NEW.valid_from, 'valid_until', NEW.valid_until,
                             'status', NEW.status));
  RETURN NEW;
END;
$f$;

CREATE OR REPLACE FUNCTION public._employee_document_event(_doc public.employee_documents, _action text, _summary text, _extra jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $f$
DECLARE v_actor text;
BEGIN
  SELECT full_name INTO v_actor FROM public.profiles WHERE id = auth.uid();
  INSERT INTO public.activity_events (company_id, entity_type, entity_id, action, summary, tab, source,
                                      actor_id, actor_name, changes)
  VALUES (_doc.company_id, 'employee', _doc.profile_id, _action, _summary, 'gestao', 'user',
          auth.uid(), v_actor,
          jsonb_build_object('document_id', _doc.id, 'doc_type', _doc.doc_type,
                             'label', public._employee_document_label(_doc.doc_type, _doc.doc_label),
                             'valid_until', _doc.valid_until) || coalesce(_extra, '{}'::jsonb));
END;
$f$;

REVOKE ALL ON FUNCTION public._employee_document_event(public.employee_documents, text, text, jsonb) FROM PUBLIC, anon, authenticated;

COMMIT;

SELECT jsonb_build_object(
  'auditoria_ok', position('''gestao''' IN pg_get_functiondef('public.employee_documents_audit()'::regprocedure)) > 0,
  'evento_ok', position('''gestao''' IN pg_get_functiondef('public._employee_document_event(public.employee_documents,text,text,jsonb)'::regprocedure)) > 0
)::text AS resultado;
