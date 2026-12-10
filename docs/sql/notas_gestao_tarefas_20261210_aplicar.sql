-- =====================================================================
-- OmniBiz · 10/12/2026 — Ticket SUP-2026-000350
-- "Poder escrever anotações nas tarefas só para mim ou outros gestores."
--
--  * Tabela nova public.task_manager_notes, igual às anotações da ficha do
--    colaborador (employee_notes): só a gestão (gestor/owner da empresa ou
--    Super Admin) lê e escreve; quem escreveu edita/apaga (o owner também).
--  * O funcionário NUNCA vê estas notas (RLS). A "Anotação / descrição" da
--    tarefa continua a ser a nota que o funcionário vê.
--  * Cada nota fica também no histórico da tarefa (activity_events, que só a
--    gestão lê).
--  * Não mexe em tarefas, recorrências nem ponto.
-- Desfazer: notas_gestao_tarefas_20261210_desfazer.sql
-- =====================================================================
BEGIN;

DO $guard$
BEGIN
  IF to_regclass('public.task_manager_notes') IS NOT NULL THEN
    RAISE EXCEPTION 'PARAR: public.task_manager_notes já existe. Nada foi alterado.';
  END IF;
  IF to_regprocedure('public.is_company_manager(uuid,uuid)') IS NULL
     OR to_regprocedure('public.is_company_owner(uuid,uuid)') IS NULL
     OR to_regprocedure('public.is_super_admin(uuid)') IS NULL THEN
    RAISE EXCEPTION 'PARAR: faltam funções de permissão esperadas. Nada foi alterado.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.activity_events'::regclass
                 AND conname = 'activity_events_entity_type_check' AND pg_get_constraintdef(oid) ILIKE '%''task''%') THEN
    RAISE EXCEPTION 'PARAR: activity_events não aceita entity_type=task. Nada foi alterado.';
  END IF;
END
$guard$;

CREATE TABLE public.task_manager_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  task_id uuid NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (length(btrim(body)) >= 1 AND length(btrim(body)) <= 2000),
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_by_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX task_manager_notes_task_idx ON public.task_manager_notes (task_id, created_at DESC);
CREATE INDEX task_manager_notes_company_idx ON public.task_manager_notes (company_id);
COMMENT ON TABLE public.task_manager_notes IS
  'SUP-350: notas da gestão numa tarefa. Só gestores/owners/Super Admin; o funcionário não vê.';

-- Preenche/garante os campos (a empresa vem sempre da tarefa, não do ecrã).
CREATE FUNCTION public.task_manager_notes_fill()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $f$
DECLARE v_company uuid;
BEGIN
  IF TG_OP = 'INSERT' THEN
    SELECT company_id INTO v_company FROM public.tasks WHERE id = NEW.task_id;
    IF v_company IS NULL THEN RAISE EXCEPTION 'task_not_found' USING ERRCODE = 'P0002'; END IF;
    NEW.company_id := v_company;
    NEW.created_by := coalesce(auth.uid(), NEW.created_by);
    NEW.created_at := now();
    SELECT full_name INTO NEW.created_by_name FROM public.profiles WHERE id = NEW.created_by;
  ELSE
    NEW.id := OLD.id; NEW.company_id := OLD.company_id; NEW.task_id := OLD.task_id;
    NEW.created_by := OLD.created_by; NEW.created_by_name := OLD.created_by_name; NEW.created_at := OLD.created_at;
  END IF;
  NEW.body := btrim(NEW.body);
  NEW.updated_at := now();
  RETURN NEW;
END;
$f$;

CREATE TRIGGER trg_task_manager_notes_fill
BEFORE INSERT OR UPDATE ON public.task_manager_notes
FOR EACH ROW EXECUTE FUNCTION public.task_manager_notes_fill();

-- Histórico da tarefa (activity_events só é lido pela gestão).
CREATE FUNCTION public.task_manager_notes_audit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $f$
DECLARE
  r public.task_manager_notes;
  v_actor text;
BEGIN
  r := CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
  SELECT full_name INTO v_actor FROM public.profiles WHERE id = auth.uid();
  INSERT INTO public.activity_events (company_id, entity_type, entity_id, action, summary, tab, source,
                                      actor_id, actor_name, changes)
  VALUES (r.company_id, 'task', r.task_id,
          CASE TG_OP WHEN 'INSERT' THEN 'task_manager_note_added'
                     WHEN 'UPDATE' THEN 'task_manager_note_updated'
                     ELSE 'task_manager_note_deleted' END,
          CASE TG_OP WHEN 'INSERT' THEN 'Nota da gestão adicionada'
                     WHEN 'UPDATE' THEN 'Nota da gestão alterada'
                     ELSE 'Nota da gestão apagada' END,
          'gestao', CASE WHEN auth.uid() IS NULL THEN 'system' ELSE 'user' END, auth.uid(), v_actor,
          jsonb_build_object('note_id', r.id, 'body', left(r.body, 300)));
  RETURN NULL;
END;
$f$;

CREATE TRIGGER trg_task_manager_notes_audit
AFTER INSERT OR UPDATE OF body OR DELETE ON public.task_manager_notes
FOR EACH ROW EXECUTE FUNCTION public.task_manager_notes_audit();

ALTER TABLE public.task_manager_notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "task notes read manager" ON public.task_manager_notes
  FOR SELECT TO authenticated
  USING (public.is_company_manager(auth.uid(), company_id) OR public.is_super_admin(auth.uid()));

CREATE POLICY "task notes insert manager" ON public.task_manager_notes
  FOR INSERT TO authenticated
  WITH CHECK (
    (public.is_company_manager(auth.uid(), company_id) OR public.is_super_admin(auth.uid()))
    AND EXISTS (SELECT 1 FROM public.tasks t WHERE t.id = task_id AND t.company_id = task_manager_notes.company_id)
  );

CREATE POLICY "task notes update author or owner" ON public.task_manager_notes
  FOR UPDATE TO authenticated
  USING ((public.is_company_manager(auth.uid(), company_id) OR public.is_super_admin(auth.uid()))
         AND (created_by = auth.uid() OR public.is_company_owner(auth.uid(), company_id) OR public.is_super_admin(auth.uid())))
  WITH CHECK (public.is_company_manager(auth.uid(), company_id) OR public.is_super_admin(auth.uid()));

CREATE POLICY "task notes delete author or owner" ON public.task_manager_notes
  FOR DELETE TO authenticated
  USING ((public.is_company_manager(auth.uid(), company_id) OR public.is_super_admin(auth.uid()))
         AND (created_by = auth.uid() OR public.is_company_owner(auth.uid(), company_id) OR public.is_super_admin(auth.uid())));

REVOKE ALL ON public.task_manager_notes FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.task_manager_notes TO authenticated;
REVOKE ALL ON FUNCTION public.task_manager_notes_fill() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.task_manager_notes_audit() FROM PUBLIC, anon, authenticated;

COMMIT;

SELECT jsonb_build_object(
  'tabela', to_regclass('public.task_manager_notes') IS NOT NULL,
  'rls_ativo', (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.task_manager_notes'::regclass),
  'politicas', (SELECT count(*) FROM pg_policies WHERE schemaname = 'public' AND tablename = 'task_manager_notes')
)::text AS resultado;
