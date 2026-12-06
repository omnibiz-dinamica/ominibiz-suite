-- =====================================================================
-- OmniBiz · 06/12/2026 — Ticket SUP-2026-000352
-- Documentos do colaborador com histórico + Limosa + "outro documento".
--
--  * Nova tabela public.employee_documents (uma linha por documento).
--  * Os campos atuais da ficha (main_doc_*, passport_*, driver_license_*,
--    a1_*, health_card_*) CONTINUAM a ser o documento em vigor: nada do que
--    já funciona (alertas, exportação, análise com IA) muda.
--  * Trigger em profiles: quando o número de um documento muda (ou a
--    validade muda num documento já caducado), o anterior fica no histórico
--    como "substituído" e entra o novo como "ativo". Correção da validade de
--    um documento ainda válido = corrige a linha em vigor (sem histórico).
--  * Limosa e "outro documento" vivem só nesta tabela (podem ser vários).
--  * Cancelar (ex.: Limosa cancelada) = status 'cancelado' + data + motivo.
--  * "Caducado" não se grava: é valid_until < hoje (calculado no ecrã).
--  * Cada alteração direta fica em activity_events (separador Histórico).
--  * Preenche o histórico com os documentos que já estão nas fichas.
-- Desfazer: documentos_colaborador_historico_20261206_desfazer.sql
-- =====================================================================
BEGIN;

DO $$
BEGIN
  IF to_regclass('public.employee_documents') IS NOT NULL THEN
    RAISE EXCEPTION 'PARAR: public.employee_documents já existe. Nada foi alterado.';
  END IF;
  IF to_regprocedure('public.is_company_manager(uuid, uuid)') IS NULL
     OR to_regprocedure('public.is_company_accountant(uuid, uuid)') IS NULL THEN
    RAISE EXCEPTION 'PARAR: faltam is_company_manager / is_company_accountant. Nada foi alterado.';
  END IF;
END
$$;

CREATE TABLE public.employee_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL,
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  doc_type text NOT NULL CHECK (doc_type IN ('cc','tr','passport','driver_license','a1','health_card','limosa','other')),
  doc_label text,
  number text,
  valid_from date,
  valid_until date,
  status text NOT NULL DEFAULT 'ativo' CHECK (status IN ('ativo','substituido','cancelado')),
  cancelled_at date,
  cancel_reason text,
  attachment_id uuid REFERENCES public.employee_attachments(id) ON DELETE SET NULL,
  notes text,
  source text NOT NULL DEFAULT 'manual' CHECK (source IN ('manual','ficha','importado')),
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT employee_documents_other_label CHECK (doc_type <> 'other' OR length(btrim(coalesce(doc_label, ''))) >= 2),
  CONSTRAINT employee_documents_dates CHECK (valid_from IS NULL OR valid_until IS NULL OR valid_until >= valid_from),
  CONSTRAINT employee_documents_cancel CHECK (status <> 'cancelado' OR cancelled_at IS NOT NULL)
);

CREATE INDEX employee_documents_profile_idx ON public.employee_documents (profile_id, doc_type, status);
CREATE INDEX employee_documents_company_idx ON public.employee_documents (company_id, doc_type, valid_until);
-- Um só documento em vigor por tipo "da ficha" (Limosa e outros podem ser vários).
CREATE UNIQUE INDEX employee_documents_one_active
  ON public.employee_documents (profile_id, doc_type)
  WHERE status = 'ativo' AND doc_type IN ('cc','tr','passport','driver_license','a1','health_card');

ALTER TABLE public.employee_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "employee documents read" ON public.employee_documents
  FOR SELECT TO authenticated
  USING (public.is_company_manager(auth.uid(), company_id)
         OR public.is_company_accountant(auth.uid(), company_id)
         OR profile_id = auth.uid());
CREATE POLICY "employee documents insert manager" ON public.employee_documents
  FOR INSERT TO authenticated
  WITH CHECK (public.is_company_manager(auth.uid(), company_id));
CREATE POLICY "employee documents update manager" ON public.employee_documents
  FOR UPDATE TO authenticated
  USING (public.is_company_manager(auth.uid(), company_id))
  WITH CHECK (public.is_company_manager(auth.uid(), company_id));
-- Sem política de DELETE: o histórico não se apaga (cancela-se).

-- ---------------------------------------------------------------------
-- Validação + auditoria das alterações diretas na tabela
-- ---------------------------------------------------------------------
CREATE FUNCTION public.employee_documents_before()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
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
  ELSE
    -- o colaborador tem de ser da empresa indicada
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
$$;

CREATE TRIGGER trg_employee_documents_before
  BEFORE INSERT OR UPDATE ON public.employee_documents
  FOR EACH ROW EXECUTE FUNCTION public.employee_documents_before();

CREATE FUNCTION public.employee_documents_audit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_label text;
  v_action text;
  v_summary text;
  v_actor text;
BEGIN
  -- Linhas criadas pela ficha (já auditada pela própria ficha) ou pela importação inicial: sem evento.
  IF TG_OP = 'INSERT' AND NEW.source IN ('ficha','importado') THEN RETURN NEW; END IF;
  -- Mudanças feitas pelo trigger da ficha: a ficha já regista a alteração.
  IF coalesce(current_setting('omnibiz.doc_from_profile', true), '') = '1' THEN RETURN NEW; END IF;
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
$$;

CREATE TRIGGER trg_employee_documents_audit
  AFTER INSERT OR UPDATE ON public.employee_documents
  FOR EACH ROW EXECUTE FUNCTION public.employee_documents_audit();

-- ---------------------------------------------------------------------
-- Ficha → histórico (o que se grava na ficha continua a ser o "em vigor")
-- ---------------------------------------------------------------------
CREATE FUNCTION public._employee_doc_from_profile(
  _company uuid, _profile uuid, _type text,
  _old_num text, _old_until date, _new_num text, _new_until date)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_active public.employee_documents%ROWTYPE;
  n_old text := upper(regexp_replace(coalesce(_old_num, ''), '[^0-9A-Za-z]', '', 'g'));
  n_new text := upper(regexp_replace(coalesce(_new_num, ''), '[^0-9A-Za-z]', '', 'g'));
BEGIN
  IF _company IS NULL THEN RETURN; END IF;
  PERFORM set_config('omnibiz.doc_from_profile', '1', true);
  IF n_old = n_new AND _old_until IS NOT DISTINCT FROM _new_until THEN RETURN; END IF;
  SELECT * INTO v_active FROM public.employee_documents
   WHERE profile_id = _profile AND doc_type = _type AND status = 'ativo'
   ORDER BY created_at DESC LIMIT 1;

  IF n_new = '' AND _new_until IS NULL THEN
    -- campo apagado na ficha: o que estava fica no histórico
    UPDATE public.employee_documents SET status = 'substituido'
     WHERE id = v_active.id;
    RETURN;
  END IF;

  -- mesmo número e documento ainda válido → é correção, não um documento novo
  IF v_active.id IS NOT NULL AND n_old = n_new AND n_new <> ''
     AND (_old_until IS NULL OR _old_until >= current_date) THEN
    UPDATE public.employee_documents
       SET number = nullif(btrim(coalesce(_new_num, '')), ''), valid_until = _new_until
     WHERE id = v_active.id;
    RETURN;
  END IF;

  UPDATE public.employee_documents SET status = 'substituido' WHERE id = v_active.id;
  INSERT INTO public.employee_documents (company_id, profile_id, doc_type, number, valid_until, status, source, created_by)
  VALUES (_company, _profile, _type, nullif(btrim(coalesce(_new_num, '')), ''), _new_until, 'ativo', 'ficha', auth.uid());
END;
$$;

CREATE FUNCTION public._profiles_documents_history()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_company uuid;
  v_old_main text := lower(coalesce(OLD.main_doc_type, 'CC'));
  v_new_main text := lower(coalesce(NEW.main_doc_type, 'CC'));
BEGIN
  SELECT ur.company_id INTO v_company FROM public.user_roles ur
   WHERE ur.user_id = NEW.id AND ur.company_id IS NOT NULL
   ORDER BY ur.created_at LIMIT 1;
  IF v_company IS NULL THEN RETURN NEW; END IF;

  IF v_new_main NOT IN ('cc','tr') THEN v_new_main := 'cc'; END IF;
  IF v_old_main NOT IN ('cc','tr') THEN v_old_main := 'cc'; END IF;
  IF v_old_main <> v_new_main THEN
    -- trocou CC ↔ TR: o principal anterior fica no histórico
    PERFORM set_config('omnibiz.doc_from_profile', '1', true);
    UPDATE public.employee_documents SET status = 'substituido'
     WHERE profile_id = NEW.id AND doc_type = v_old_main AND status = 'ativo';
    PERFORM public._employee_doc_from_profile(v_company, NEW.id, v_new_main, NULL, NULL,
                                              NEW.main_doc_number, NEW.main_doc_expires_at);
  ELSE
    PERFORM public._employee_doc_from_profile(v_company, NEW.id, v_new_main, OLD.main_doc_number, OLD.main_doc_expires_at,
                                              NEW.main_doc_number, NEW.main_doc_expires_at);
  END IF;
  PERFORM public._employee_doc_from_profile(v_company, NEW.id, 'passport', OLD.passport_number, OLD.passport_expires_at,
                                            NEW.passport_number, NEW.passport_expires_at);
  PERFORM public._employee_doc_from_profile(v_company, NEW.id, 'driver_license', OLD.driver_license_number, OLD.driver_license_expires_at,
                                            NEW.driver_license_number, NEW.driver_license_expires_at);
  PERFORM public._employee_doc_from_profile(v_company, NEW.id, 'a1', OLD.a1_number, OLD.a1_expires_at,
                                            NEW.a1_number, NEW.a1_expires_at);
  PERFORM public._employee_doc_from_profile(v_company, NEW.id, 'health_card', OLD.health_card_number, OLD.health_card_expires_at,
                                            NEW.health_card_number, NEW.health_card_expires_at);
  PERFORM set_config('omnibiz.doc_from_profile', '', true);
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_documents_history
  AFTER UPDATE OF main_doc_type, main_doc_number, main_doc_expires_at, passport_number, passport_expires_at,
                  driver_license_number, driver_license_expires_at, a1_number, a1_expires_at,
                  health_card_number, health_card_expires_at
  ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public._profiles_documents_history();

REVOKE ALL ON FUNCTION public._employee_doc_from_profile(uuid, uuid, text, text, date, text, date) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public._profiles_documents_history() FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.employee_documents_audit() FROM public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Preencher com o que já está nas fichas (1 linha "ativo" por documento)
-- ---------------------------------------------------------------------
WITH pc AS (
  SELECT p.*, (SELECT ur.company_id FROM public.user_roles ur
               WHERE ur.user_id = p.id AND ur.company_id IS NOT NULL
               ORDER BY ur.created_at LIMIT 1) AS company
  FROM public.profiles p
), docs AS (
  SELECT company, id, CASE WHEN upper(coalesce(main_doc_type, 'CC')) = 'TR' THEN 'tr' ELSE 'cc' END AS t,
         main_doc_number AS n, main_doc_expires_at AS d FROM pc
  UNION ALL SELECT company, id, 'passport', passport_number, passport_expires_at FROM pc
  UNION ALL SELECT company, id, 'driver_license', driver_license_number, driver_license_expires_at FROM pc
  UNION ALL SELECT company, id, 'a1', a1_number, a1_expires_at FROM pc
  UNION ALL SELECT company, id, 'health_card', health_card_number, health_card_expires_at FROM pc
)
INSERT INTO public.employee_documents (company_id, profile_id, doc_type, number, valid_until, status, source, created_by)
SELECT company, id, t, nullif(btrim(coalesce(n, '')), ''), d, 'ativo', 'importado', NULL
FROM docs
WHERE company IS NOT NULL AND (nullif(btrim(coalesce(n, '')), '') IS NOT NULL OR d IS NOT NULL);

SELECT doc_type, count(*) AS documentos,
       count(*) FILTER (WHERE valid_until < current_date) AS ja_caducados
FROM public.employee_documents GROUP BY doc_type ORDER BY doc_type;

COMMIT;
