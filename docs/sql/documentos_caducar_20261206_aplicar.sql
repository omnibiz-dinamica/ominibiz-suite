-- =====================================================================
-- OmniBiz · 06/12/2026 — Ticket SUP-2026-000355 (documentos a caducar)
-- Depende de: documentos_colaborador_historico_20261206_aplicar.sql (SUP-352)
--
--  * A tarefa diária que já existe (cron "employee-doc-expiries-daily",
--    07:00 UTC, public.notify_document_expiries) passa a:
--      - ler os documentos em vigor de public.employee_documents (inclui
--        Limosa e "outro documento") + medicina do trabalho e renovação de
--        contrato da ficha;
--      - avisar aos 90, 60 e 30 dias, apanhando também os que já estão
--        dentro do prazo (antes só avisava no dia exato e nunca avisou);
--      - avisar os gestores (e o colaborador, como já fazia) com link:
--        gestor → ficha do colaborador no separador Documentos;
--        colaborador → Perfil, onde pode enviar o documento renovado;
--      - ignorar colaboradores inativos.
--    O horário do cron não muda.
--  * Renovação: o gestor regista "renovação pedida" (data, quem, nota) e
--    pode avisar o colaborador. Quando entra a nova validade (documento
--    novo, ou a validade em vigor passa para uma data posterior) o pedido
--    fica concluído e os alertas voltam a contar a partir da nova data.
--  * Limosa / outro documento: "Registar renovação" = o anterior fica
--    "substituído" e entra o novo, numa só operação.
--  * O colaborador envia o documento renovado pelo Perfil (ficheiro fica
--    nos Anexos da ficha, só para a gestão) e os gestores são avisados.
--  * Tudo fica em activity_events (separador Histórico da ficha).
-- Desfazer: documentos_caducar_20261206_desfazer.sql
-- =====================================================================

-- Tipos de aviso novos (têm de ficar fora da transação; não se apagam no desfazer).
ALTER TYPE public.notification_event ADD VALUE IF NOT EXISTS 'employee_document_expiring';
ALTER TYPE public.notification_event ADD VALUE IF NOT EXISTS 'employee_document_requested';
ALTER TYPE public.notification_event ADD VALUE IF NOT EXISTS 'employee_document_submitted';

BEGIN;

DO $guard$
BEGIN
  IF to_regclass('public.employee_documents') IS NULL THEN
    RAISE EXCEPTION 'PARAR: falta public.employee_documents (correr primeiro o SQL do SUP-352). Nada foi alterado.';
  END IF;
  IF EXISTS (SELECT 1 FROM public._omnibiz_fn_backup WHERE tag = 'documentos_caducar_20261206') THEN
    RAISE EXCEPTION 'PARAR: este script já foi aplicado. Nada foi alterado.';
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public'
             AND table_name = 'employee_documents' AND column_name = 'renewal_requested_at') THEN
    RAISE EXCEPTION 'PARAR: as colunas de renovação já existem. Nada foi alterado.';
  END IF;
  IF to_regprocedure('public.notify_document_expiries()') IS NULL
     OR to_regprocedure('public.employee_documents_before()') IS NULL
     OR to_regprocedure('public.employee_documents_audit()') IS NULL THEN
    RAISE EXCEPTION 'PARAR: faltam funções esperadas. Nada foi alterado.';
  END IF;
  IF to_regclass('public.employee_document_alerts') IS NULL THEN
    RAISE EXCEPTION 'PARAR: falta public.employee_document_alerts. Nada foi alterado.';
  END IF;
END
$guard$;

-- Cópia das funções atuais (o desfazer repõe-nas tal como estão hoje).
INSERT INTO public._omnibiz_fn_backup (tag, fn, def, def_md5)
SELECT 'documentos_caducar_20261206', f,
       pg_get_functiondef(f::regprocedure), md5(pg_get_functiondef(f::regprocedure))
FROM unnest(ARRAY['public.notify_document_expiries()',
                  'public.employee_documents_before()',
                  'public.employee_documents_audit()']) AS f;

-- ---------------------------------------------------------------------
-- Colunas da renovação e do envio pelo colaborador
-- ---------------------------------------------------------------------
ALTER TABLE public.employee_documents
  ADD COLUMN renewal_requested_at date,
  ADD COLUMN renewal_requested_by uuid,
  ADD COLUMN renewal_note text,
  ADD COLUMN submitted_at timestamptz,
  ADD COLUMN submitted_attachment_id uuid REFERENCES public.employee_attachments(id) ON DELETE SET NULL,
  ADD COLUMN submitted_note text;
COMMENT ON COLUMN public.employee_documents.renewal_requested_at IS
  'SUP-355: dia em que a gestão pediu a renovação. Limpa-se quando entra a nova validade.';
COMMENT ON COLUMN public.employee_documents.submitted_at IS
  'SUP-355: quando o colaborador enviou o documento renovado pelo Perfil.';

-- Validação (igual à do SUP-352 + fecho do pedido quando a validade avança).
CREATE OR REPLACE FUNCTION public.employee_documents_before()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $f$
BEGIN
  NEW.number := nullif(btrim(coalesce(NEW.number, '')), '');
  NEW.doc_label := nullif(btrim(coalesce(NEW.doc_label, '')), '');
  NEW.updated_at := now();
  NEW.updated_by := auth.uid();
  IF TG_OP = 'UPDATE' THEN
    IF NEW.profile_id <> OLD.profile_id OR NEW.company_id <> OLD.company_id OR NEW.doc_type <> OLD.doc_type THEN
      RAISE EXCEPTION 'document_identity_locked' USING ERRCODE = '42501';
    END IF;
    IF OLD.status = 'cancelado' AND NEW.status <> 'cancelado' THEN
      RAISE EXCEPTION 'document_cancelled' USING ERRCODE = '42501';
    END IF;
    -- SUP-355: a validade em vigor avançou → a renovação está feita.
    IF NEW.status = 'ativo' AND NEW.valid_until IS NOT NULL
       AND (OLD.valid_until IS NULL OR NEW.valid_until > OLD.valid_until) THEN
      NEW.renewal_requested_at := NULL;
      NEW.renewal_requested_by := NULL;
      NEW.renewal_note := NULL;
      NEW.submitted_at := NULL;
      NEW.submitted_attachment_id := NULL;
      NEW.submitted_note := NULL;
    END IF;
  ELSE
    IF NOT EXISTS (SELECT 1 FROM public.user_roles ur
                   WHERE ur.user_id = NEW.profile_id AND ur.company_id = NEW.company_id) THEN
      RAISE EXCEPTION 'profile_not_in_company' USING ERRCODE = '42501';
    END IF;
  END IF;
  IF NEW.status = 'cancelado' AND NEW.cancelled_at IS NULL THEN
    NEW.cancelled_at := current_date;
  END IF;
  RETURN NEW;
END;
$f$;

-- Auditoria (igual à do SUP-352 + as funções abaixo registam o seu próprio evento).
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
  VALUES (NEW.company_id, 'employee', NEW.profile_id, v_action, v_summary, 'documentos', 'user',
          auth.uid(), v_actor,
          jsonb_build_object('document_id', NEW.id, 'doc_type', NEW.doc_type, 'label', v_label,
                             'number_last4', right(coalesce(NEW.number, ''), 4),
                             'valid_from', NEW.valid_from, 'valid_until', NEW.valid_until,
                             'status', NEW.status));
  RETURN NEW;
END;
$f$;

-- Nome do documento para textos (mesmo critério do ecrã).
CREATE FUNCTION public._employee_document_label(_type text, _label text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $f$
  SELECT CASE _type
    WHEN 'cc' THEN 'Cartão de Cidadão' WHEN 'tr' THEN 'Título de Residência'
    WHEN 'passport' THEN 'Passaporte' WHEN 'driver_license' THEN 'Carta de condução'
    WHEN 'a1' THEN 'A1' WHEN 'health_card' THEN 'Cartão de saúde'
    WHEN 'limosa' THEN 'Limosa' WHEN 'occ_health' THEN 'Medicina do trabalho'
    WHEN 'contract_renewal' THEN 'Renovação de contrato'
    ELSE coalesce(nullif(btrim(_label), ''), 'Outro documento') END
$f$;

-- Evento no Histórico da ficha.
CREATE FUNCTION public._employee_document_event(_doc public.employee_documents, _action text, _summary text, _extra jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $f$
DECLARE v_actor text;
BEGIN
  SELECT full_name INTO v_actor FROM public.profiles WHERE id = auth.uid();
  INSERT INTO public.activity_events (company_id, entity_type, entity_id, action, summary, tab, source,
                                      actor_id, actor_name, changes)
  VALUES (_doc.company_id, 'employee', _doc.profile_id, _action, _summary, 'documentos', 'user',
          auth.uid(), v_actor,
          jsonb_build_object('document_id', _doc.id, 'doc_type', _doc.doc_type,
                             'label', public._employee_document_label(_doc.doc_type, _doc.doc_label),
                             'valid_until', _doc.valid_until) || coalesce(_extra, '{}'::jsonb));
END;
$f$;

-- ---------------------------------------------------------------------
-- Gestor: pedir a renovação (e, se quiser, avisar o colaborador)
-- ---------------------------------------------------------------------
CREATE FUNCTION public.employee_document_request_renewal(_document_id uuid, _note text DEFAULT NULL,
                                                        _notify_employee boolean DEFAULT true)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $f$
DECLARE
  d public.employee_documents%ROWTYPE;
  v_label text;
  v_note text := nullif(btrim(coalesce(_note, '')), '');
BEGIN
  SELECT * INTO d FROM public.employee_documents WHERE id = _document_id FOR UPDATE;
  IF d.id IS NULL THEN RAISE EXCEPTION 'document_not_found' USING ERRCODE = 'P0002'; END IF;
  IF NOT public.is_company_manager(auth.uid(), d.company_id) THEN
    RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501';
  END IF;
  IF d.status <> 'ativo' THEN RAISE EXCEPTION 'document_not_active' USING ERRCODE = '22023'; END IF;
  IF length(coalesce(v_note, '')) > 500 THEN RAISE EXCEPTION 'note_too_long' USING ERRCODE = '22023'; END IF;

  PERFORM set_config('omnibiz.doc_skip_audit', '1', true);
  UPDATE public.employee_documents
     SET renewal_requested_at = current_date, renewal_requested_by = auth.uid(), renewal_note = v_note
   WHERE id = d.id
   RETURNING * INTO d;
  PERFORM set_config('omnibiz.doc_skip_audit', '', true);

  v_label := public._employee_document_label(d.doc_type, d.doc_label);
  PERFORM public._employee_document_event(d, 'employee_document_renewal_requested',
    'Renovação pedida: ' || v_label || coalesce(' — ' || v_note, ''),
    jsonb_build_object('employee_notified', coalesce(_notify_employee, false)));

  IF coalesce(_notify_employee, false) THEN
    PERFORM public._notify(d.company_id, d.profile_id, NULL,
      'employee_document_requested'::public.notification_event,
      'Documento a renovar: ' || v_label,
      'A gestão pede o documento renovado' ||
        coalesce(' (válido até ' || to_char(d.valid_until, 'DD/MM/YYYY') || ')', '') ||
        '. Envie-o no seu Perfil.' || coalesce(' Nota: ' || v_note, ''),
      'alta'::public.notification_priority,
      jsonb_build_object('document_id', d.id, 'doc_type', d.doc_type, 'link', '/app/perfil',
                         'requested_on', current_date));
  END IF;
  RETURN jsonb_build_object('id', d.id, 'renewal_requested_at', d.renewal_requested_at);
END;
$f$;

-- ---------------------------------------------------------------------
-- Gestor: renovar Limosa / outro documento (o anterior fica no histórico)
-- (CC, TR, passaporte, carta, A1 e cartão de saúde renovam-se na ficha.)
-- ---------------------------------------------------------------------
CREATE FUNCTION public.employee_document_renew(_document_id uuid, _number text, _valid_from date,
                                               _valid_until date, _notes text DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $f$
DECLARE
  d public.employee_documents%ROWTYPE;
  v_new uuid;
BEGIN
  SELECT * INTO d FROM public.employee_documents WHERE id = _document_id FOR UPDATE;
  IF d.id IS NULL THEN RAISE EXCEPTION 'document_not_found' USING ERRCODE = 'P0002'; END IF;
  IF NOT public.is_company_manager(auth.uid(), d.company_id) THEN
    RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501';
  END IF;
  IF d.doc_type NOT IN ('limosa', 'other') THEN
    RAISE EXCEPTION 'renew_in_profile' USING ERRCODE = '22023';
  END IF;
  IF d.status <> 'ativo' THEN RAISE EXCEPTION 'document_not_active' USING ERRCODE = '22023'; END IF;
  IF _valid_until IS NULL THEN RAISE EXCEPTION 'valid_until_required' USING ERRCODE = '22023'; END IF;
  IF d.doc_type = 'limosa' AND _valid_from IS NULL THEN
    RAISE EXCEPTION 'valid_from_required' USING ERRCODE = '22023';
  END IF;
  IF _valid_from IS NOT NULL AND _valid_until < _valid_from THEN
    RAISE EXCEPTION 'dates_inverted' USING ERRCODE = '22023';
  END IF;
  IF d.valid_until IS NOT NULL AND _valid_until <= d.valid_until THEN
    RAISE EXCEPTION 'renewal_not_later' USING ERRCODE = '22023';
  END IF;

  PERFORM set_config('omnibiz.doc_skip_audit', '1', true);
  UPDATE public.employee_documents SET status = 'substituido' WHERE id = d.id;
  INSERT INTO public.employee_documents (company_id, profile_id, doc_type, doc_label, number,
                                         valid_from, valid_until, status, notes, source, created_by)
  VALUES (d.company_id, d.profile_id, d.doc_type, d.doc_label, _number, _valid_from, _valid_until,
          'ativo', nullif(btrim(coalesce(_notes, '')), ''), 'manual', auth.uid())
  RETURNING id INTO v_new;
  PERFORM set_config('omnibiz.doc_skip_audit', '', true);

  PERFORM public._employee_document_event(d, 'employee_document_renewed',
    'Documento renovado: ' || public._employee_document_label(d.doc_type, d.doc_label) ||
      ' — nova validade ' || to_char(_valid_until, 'DD/MM/YYYY'),
    jsonb_build_object('new_document_id', v_new, 'new_valid_from', _valid_from, 'new_valid_until', _valid_until,
                       'previous_valid_until', d.valid_until));
  RETURN v_new;
END;
$f$;

-- ---------------------------------------------------------------------
-- Colaborador: enviar o documento renovado (o ficheiro já foi carregado
-- para employee-docs/<empresa>/<o próprio>/...). Fica nos Anexos só para a gestão.
-- ---------------------------------------------------------------------
CREATE FUNCTION public.employee_document_submit(_document_id uuid, _storage_path text, _file_name text,
                                                _mime_type text, _size_bytes bigint, _note text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $f$
DECLARE
  d public.employee_documents%ROWTYPE;
  v_att uuid;
  v_label text;
  v_name text;
  v_note text := nullif(btrim(coalesce(_note, '')), '');
  v_mgr record;
  v_cat text;
BEGIN
  SELECT * INTO d FROM public.employee_documents WHERE id = _document_id FOR UPDATE;
  IF d.id IS NULL OR d.profile_id <> auth.uid() THEN
    RAISE EXCEPTION 'document_not_found' USING ERRCODE = 'P0002';
  END IF;
  IF d.status <> 'ativo' THEN RAISE EXCEPTION 'document_not_active' USING ERRCODE = '22023'; END IF;
  IF length(coalesce(v_note, '')) > 500 THEN RAISE EXCEPTION 'note_too_long' USING ERRCODE = '22023'; END IF;
  IF split_part(coalesce(_storage_path, ''), '/', 1) <> d.company_id::text
     OR split_part(_storage_path, '/', 2) <> auth.uid()::text
     OR NOT EXISTS (SELECT 1 FROM storage.objects o WHERE o.bucket_id = 'employee-docs' AND o.name = _storage_path) THEN
    RAISE EXCEPTION 'file_not_found' USING ERRCODE = '22023';
  END IF;

  v_label := public._employee_document_label(d.doc_type, d.doc_label);
  v_cat := CASE WHEN d.doc_type IN ('cc','tr','passport','driver_license','a1','health_card') THEN d.doc_type ELSE 'other' END;
  INSERT INTO public.employee_attachments (profile_id, company_id, category, file_name, storage_path,
                                           mime_type, size_bytes, notes, uploaded_by, employee_visible)
  VALUES (d.profile_id, d.company_id, v_cat, left(coalesce(nullif(btrim(_file_name), ''), 'documento'), 200),
          _storage_path, _mime_type, _size_bytes,
          'Enviado pelo colaborador (renovação de ' || v_label || ')' || coalesce(': ' || v_note, ''),
          auth.uid(), false)
  RETURNING id INTO v_att;

  PERFORM set_config('omnibiz.doc_skip_audit', '1', true);
  UPDATE public.employee_documents
     SET submitted_at = now(), submitted_attachment_id = v_att, submitted_note = v_note
   WHERE id = d.id
   RETURNING * INTO d;
  PERFORM set_config('omnibiz.doc_skip_audit', '', true);

  PERFORM public._employee_document_event(d, 'employee_document_submitted',
    'Documento enviado pelo colaborador: ' || v_label || coalesce(' — ' || v_note, ''),
    jsonb_build_object('attachment_id', v_att));

  SELECT full_name INTO v_name FROM public.profiles WHERE id = d.profile_id;
  FOR v_mgr IN SELECT DISTINCT ur.user_id FROM public.user_roles ur
               WHERE ur.company_id = d.company_id AND ur.role IN ('manager', 'owner') LOOP
    PERFORM public._notify(d.company_id, v_mgr.user_id, NULL,
      'employee_document_submitted'::public.notification_event,
      'Documento renovado recebido',
      coalesce(v_name, 'Colaborador') || ' enviou ' || v_label || '. Confira e atualize a validade na ficha.',
      'media'::public.notification_priority,
      jsonb_build_object('document_id', d.id, 'attachment_id', v_att, 'user_id', d.profile_id,
                         'link', '/app/equipe?employee=' || d.profile_id || '&tab=docs'));
  END LOOP;
  RETURN jsonb_build_object('id', d.id, 'attachment_id', v_att, 'submitted_at', d.submitted_at);
END;
$f$;

-- ---------------------------------------------------------------------
-- Tarefa diária (mesmo cron): avisos aos 90, 60 e 30 dias
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.notify_document_expiries()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $f$
DECLARE
  v_count int := 0;
  v_doc record;
  v_mgr record;
  v_days int;
  v_threshold smallint;
  v_label text;
  v_when text;
  v_body text;
  v_inserted uuid;
BEGIN
  FOR v_doc IN
    -- documentos em vigor (ficha + Limosa + outros)
    SELECT d.profile_id, d.company_id, p.full_name, 'doc:' || d.id::text AS alert_key,
           d.doc_type, d.doc_label, d.valid_until AS expires_at, d.renewal_requested_at, d.id AS document_id
      FROM public.employee_documents d
      JOIN public.profiles p ON p.id = d.profile_id
     WHERE d.status = 'ativo' AND d.valid_until IS NOT NULL
       AND d.valid_until BETWEEN current_date AND current_date + 90
       AND COALESCE(p.is_active, true) AND lower(COALESCE(p.status, 'ativo')) <> 'inativo'
    UNION ALL
    -- medicina do trabalho e renovação de contrato continuam a vir da ficha
    SELECT p.id, COALESCE(p.company_id_primary, p.current_company_id), p.full_name, x.k,
           x.k, NULL::text, x.dt, NULL::date, NULL::uuid
      FROM public.profiles p
      CROSS JOIN LATERAL (VALUES ('occ_health', p.occ_health_next_at),
                                 ('contract_renewal', p.contract_renewal_date)) AS x(k, dt)
     WHERE x.dt IS NOT NULL AND x.dt BETWEEN current_date AND current_date + 90
       AND COALESCE(p.company_id_primary, p.current_company_id) IS NOT NULL
       AND COALESCE(p.is_active, true) AND lower(COALESCE(p.status, 'ativo')) <> 'inativo'
  LOOP
    v_days := v_doc.expires_at - current_date;
    v_threshold := CASE WHEN v_days <= 30 THEN 30 WHEN v_days <= 60 THEN 60 ELSE 90 END;
    v_inserted := NULL;
    INSERT INTO public.employee_document_alerts (profile_id, company_id, doc_type, expires_at, threshold_days)
    VALUES (v_doc.profile_id, v_doc.company_id, v_doc.alert_key, v_doc.expires_at, v_threshold)
    ON CONFLICT (profile_id, doc_type, expires_at, threshold_days) DO NOTHING
    RETURNING id INTO v_inserted;
    CONTINUE WHEN v_inserted IS NULL;

    v_label := public._employee_document_label(v_doc.doc_type, v_doc.doc_label);
    v_when := CASE WHEN v_days = 0 THEN 'hoje' WHEN v_days = 1 THEN 'amanhã' ELSE 'em ' || v_days || ' dias' END
              || ' (' || to_char(v_doc.expires_at, 'DD/MM/YYYY') || ')';

    -- colaborador (como já acontecia); nos documentos, com link para enviar o renovado no Perfil
    PERFORM public._notify(v_doc.company_id, v_doc.profile_id, NULL,
      'employee_document_expiring'::public.notification_event,
      CASE WHEN v_doc.doc_type = 'contract_renewal' THEN 'Renovação de contrato próxima'
           ELSE v_label || ' a caducar' END,
      v_label || ': vence ' || v_when || '.'
        || CASE WHEN v_doc.document_id IS NOT NULL THEN ' Pode enviar o documento renovado no seu Perfil.' ELSE '' END,
      CASE WHEN v_threshold = 30 THEN 'alta'::public.notification_priority ELSE 'media'::public.notification_priority END,
      jsonb_build_object('kind', 'doc_expiry', 'doc_type', v_doc.doc_type, 'document_id', v_doc.document_id,
                         'expires_at', v_doc.expires_at, 'threshold', v_threshold)
        || CASE WHEN v_doc.document_id IS NOT NULL THEN jsonb_build_object('link', '/app/perfil') ELSE '{}'::jsonb END);

    v_body := v_label || ' de ' || COALESCE(v_doc.full_name, 'colaborador') || ': vence ' || v_when || '.'
              || CASE WHEN v_doc.renewal_requested_at IS NOT NULL
                      THEN ' Renovação pedida em ' || to_char(v_doc.renewal_requested_at, 'DD/MM/YYYY') || '.'
                      ELSE '' END;
    FOR v_mgr IN SELECT DISTINCT ur.user_id FROM public.user_roles ur
                 WHERE ur.company_id = v_doc.company_id AND ur.role IN ('manager', 'owner')
                   AND ur.user_id <> v_doc.profile_id LOOP
      PERFORM public._notify(v_doc.company_id, v_mgr.user_id, NULL,
        'employee_document_expiring'::public.notification_event,
        CASE WHEN v_doc.doc_type = 'contract_renewal' THEN 'Renovação de contrato de colaborador'
             ELSE 'Documento de colaborador a caducar' END,
        v_body,
        CASE WHEN v_threshold = 30 THEN 'alta'::public.notification_priority ELSE 'media'::public.notification_priority END,
        jsonb_build_object('kind', 'doc_expiry', 'profile_id', v_doc.profile_id, 'user_id', v_doc.profile_id,
                           'doc_type', v_doc.doc_type, 'document_id', v_doc.document_id,
                           'expires_at', v_doc.expires_at, 'threshold', v_threshold,
                           'link', '/app/equipe?employee=' || v_doc.profile_id || '&tab=docs'));
    END LOOP;
    v_count := v_count + 1;
  END LOOP;
  RETURN v_count;
END;
$f$;

REVOKE ALL ON FUNCTION public.notify_document_expiries() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._employee_document_event(public.employee_documents, text, text, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.employee_document_request_renewal(uuid, text, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.employee_document_renew(uuid, text, date, date, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.employee_document_submit(uuid, text, text, text, bigint, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.employee_document_request_renewal(uuid, text, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.employee_document_renew(uuid, text, date, date, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.employee_document_submit(uuid, text, text, text, bigint, text) TO authenticated;

COMMIT;

SELECT jsonb_build_object(
  'cron', (SELECT jsonb_build_object('job', jobname, 'horario', schedule, 'ativo', active)
             FROM cron.job WHERE command ILIKE '%notify_document_expiries%' LIMIT 1),
  'documentos_em_vigor_ate_90_dias', (SELECT count(*) FROM public.employee_documents
                                       WHERE status = 'ativo' AND valid_until BETWEEN current_date AND current_date + 90),
  'colunas_novas', (SELECT count(*) FROM information_schema.columns WHERE table_schema = 'public'
                     AND table_name = 'employee_documents'
                     AND column_name IN ('renewal_requested_at', 'submitted_at', 'submitted_attachment_id'))
)::text AS resultado;
