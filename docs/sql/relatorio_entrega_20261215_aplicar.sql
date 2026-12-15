-- =====================================================================
-- OmniBiz · 15/12/2026 — Relatório de entrega da tarefa
-- (fotos antes / depois, checklist, observações, supervisor e assinatura)
--
--  * clients.delivery_report_required (por omissão: não). Os clientes cujo
--    nome contém "Coifa" ficam ligados (pedido do Eduardo: Coifa por enquanto).
--  * tasks.delivery_report_required: NULL = segue o cliente; true/false = a
--    tarefa manda.
--  * public.task_delivery_reports: um relatório por tarefa, com número
--    sequencial por empresa (dado ao criar) e o PDF gerado no idioma do sistema. O funcionário a quem
--    a tarefa está atribuída cria e edita enquanto está em rascunho; depois de
--    "enviado" só a gestão o pode reabrir. Ao enviar, o banco exige fotos antes
--    e depois, as 4 respostas, o nome do supervisor e a assinatura.
--  * Bucket privado "task-delivery" (<empresa>/<tarefa>/<ficheiro>), criado
--    ANTES no ecrã Cloud > Storage (o Lovable não deixa criá-lo por SQL).
--    Lê/escreve quem tem a tarefa e a gestão.
--  * Envio e reabertura ficam no histórico da tarefa (activity_events).
--
--  Não altera nenhum dado existente, exceto ligar a opção nos clientes Coifa.
--  Desfazer: relatorio_entrega_20261215_desfazer.sql
-- =====================================================================
BEGIN;

DO $guard$
BEGIN
  IF to_regclass('public.tasks') IS NULL OR to_regclass('public.clients') IS NULL
     OR to_regclass('public.activity_events') IS NULL OR to_regclass('public.profiles') IS NULL THEN
    RAISE EXCEPTION 'PARAR: faltam tabelas esperadas. Nada foi alterado.';
  END IF;
  IF to_regclass('public.task_delivery_reports') IS NOT NULL THEN
    RAISE EXCEPTION 'PARAR: task_delivery_reports já existe (script já aplicado?). Nada foi alterado.';
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public'
             AND ((table_name = 'clients' AND column_name = 'delivery_report_required')
               OR (table_name = 'tasks' AND column_name = 'delivery_report_required'))) THEN
    RAISE EXCEPTION 'PARAR: a coluna delivery_report_required já existe. Nada foi alterado.';
  END IF;
  -- O Lovable Cloud não deixa criar buckets por SQL: crie-o antes em
  -- Cloud > Storage > New bucket, nome task-delivery, privado.
  IF NOT EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'task-delivery') THEN
    RAISE EXCEPTION 'PARAR: crie primeiro o bucket task-delivery (privado) em Cloud > Storage > New bucket. Nada foi alterado.';
  END IF;
  IF EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'task-delivery' AND public) THEN
    RAISE EXCEPTION 'PARAR: o bucket task-delivery está público; tem de ser privado. Nada foi alterado.';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND policyname LIKE 'task-delivery%') THEN
    RAISE EXCEPTION 'PARAR: já existem políticas task-delivery no storage. Nada foi alterado.';
  END IF;
  IF to_regprocedure('public.is_company_manager(uuid,uuid)') IS NULL
     OR to_regprocedure('public.is_super_admin(uuid)') IS NULL THEN
    RAISE EXCEPTION 'PARAR: faltam funções de permissão. Nada foi alterado.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.activity_events'::regclass
                 AND conname = 'activity_events_entity_type_check' AND pg_get_constraintdef(oid) ILIKE '%''task''%') THEN
    RAISE EXCEPTION 'PARAR: activity_events não aceita entity_type=task. Nada foi alterado.';
  END IF;
END
$guard$;

-- 1) Opção no cliente e na tarefa
ALTER TABLE public.clients ADD COLUMN delivery_report_required boolean NOT NULL DEFAULT false;
ALTER TABLE public.tasks ADD COLUMN delivery_report_required boolean;
COMMENT ON COLUMN public.clients.delivery_report_required IS 'Tarefas deste cliente pedem relatório de entrega (fotos, supervisor, assinatura).';
COMMENT ON COLUMN public.tasks.delivery_report_required IS 'NULL = segue o cliente; true/false = decide a tarefa.';
UPDATE public.clients SET delivery_report_required = true WHERE name ILIKE '%coifa%';

-- 2) Converte texto em uuid sem rebentar (caminhos do storage)
CREATE FUNCTION public._try_uuid(_t text) RETURNS uuid
LANGUAGE plpgsql IMMUTABLE AS $f$
BEGIN
  RETURN _t::uuid;
EXCEPTION WHEN others THEN
  RETURN NULL;
END;
$f$;

-- Quem pode mexer no relatório / ficheiros desta tarefa
CREATE FUNCTION public.task_delivery_can_access(_task_id uuid, _company_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $f$
  SELECT EXISTS (
    SELECT 1 FROM public.tasks t
    WHERE t.id = _task_id AND t.company_id = _company_id
      AND (t.assigned_to = auth.uid()
           OR public.is_company_manager(auth.uid(), t.company_id)
           OR public.is_super_admin(auth.uid())))
$f$;

-- 3) Tabela do relatório
CREATE TABLE public.task_delivery_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  task_id uuid NOT NULL UNIQUE REFERENCES public.tasks(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'rascunho' CHECK (status IN ('rascunho','enviado')),
  before_paths text[] NOT NULL DEFAULT '{}',
  after_paths text[] NOT NULL DEFAULT '{}',
  answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  notes text CHECK (notes IS NULL OR char_length(notes) <= 4000),
  supervisor_name text CHECK (supervisor_name IS NULL OR char_length(supervisor_name) <= 200),
  signature_path text,
  report_number integer,
  pdf_path text,
  language text CHECK (language IS NULL OR language IN ('pt-BR','en','nl-BE','fr-BE')),
  submitted_at timestamptz,
  submitted_by uuid,
  created_by uuid DEFAULT auth.uid(),
  updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (coalesce(array_length(before_paths, 1), 0) <= 20),
  CHECK (coalesce(array_length(after_paths, 1), 0) <= 20)
);
CREATE INDEX task_delivery_reports_company_idx ON public.task_delivery_reports (company_id, status);
CREATE UNIQUE INDEX task_delivery_reports_number_uq ON public.task_delivery_reports (company_id, report_number)
  WHERE report_number IS NOT NULL;

-- O funcionário só escreve ficheiros enquanto o relatório não foi enviado.
CREATE FUNCTION public.task_delivery_can_write(_task_id uuid, _company_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $f$
  SELECT public.is_company_manager(auth.uid(), _company_id)
      OR public.is_super_admin(auth.uid())
      OR (EXISTS (SELECT 1 FROM public.tasks t
                  WHERE t.id = _task_id AND t.company_id = _company_id AND t.assigned_to = auth.uid()
                    AND t.deleted_at IS NULL)
          AND NOT EXISTS (SELECT 1 FROM public.task_delivery_reports r
                          WHERE r.task_id = _task_id AND r.status = 'enviado'))
$f$;


CREATE FUNCTION public.task_delivery_reports_fill()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $f$
DECLARE
  t public.tasks%ROWTYPE;
  v_prefix text;
  v_is_mgr boolean;
  p text;
  k text;
BEGIN
  SELECT * INTO t FROM public.tasks WHERE id = NEW.task_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Tarefa não encontrada'; END IF;

  IF TG_OP = 'INSERT' THEN
    IF t.deleted_at IS NOT NULL THEN RAISE EXCEPTION 'A tarefa foi apagada'; END IF;
    NEW.company_id := t.company_id;
    NEW.created_by := auth.uid();
    NEW.created_at := now();
    -- Número do relatório por empresa (como o "FAC 432" do modelo), dado ao criar.
    PERFORM pg_advisory_xact_lock(hashtext('task_delivery_reports:' || NEW.company_id::text));
    SELECT coalesce(max(r.report_number), 0) + 1 INTO NEW.report_number
    FROM public.task_delivery_reports r WHERE r.company_id = NEW.company_id;
  ELSE
    NEW.company_id := OLD.company_id;
    NEW.task_id := OLD.task_id;
    NEW.created_by := OLD.created_by;
    NEW.created_at := OLD.created_at;
  END IF;

  v_is_mgr := public.is_company_manager(auth.uid(), NEW.company_id) OR public.is_super_admin(auth.uid());
  IF TG_OP = 'UPDATE' AND OLD.status = 'enviado' AND NOT v_is_mgr THEN
    RAISE EXCEPTION 'O relatório já foi enviado e não pode ser alterado';
  END IF;

  -- Os ficheiros têm de estar na pasta desta tarefa.
  v_prefix := NEW.company_id::text || '/' || NEW.task_id::text || '/';
  FOREACH p IN ARRAY NEW.before_paths || NEW.after_paths || ARRAY[coalesce(NEW.signature_path, v_prefix), coalesce(NEW.pdf_path, v_prefix)] LOOP
    IF left(p, length(v_prefix)) <> v_prefix THEN
      RAISE EXCEPTION 'Ficheiro fora da pasta da tarefa';
    END IF;
  END LOOP;

  NEW.supervisor_name := NULLIF(btrim(NEW.supervisor_name), '');
  NEW.notes := NULLIF(btrim(NEW.notes), '');
  NEW.updated_at := now();
  NEW.updated_by := auth.uid();

  IF NEW.status = 'enviado' AND (TG_OP = 'INSERT' OR OLD.status <> 'enviado') THEN
    IF coalesce(array_length(NEW.before_paths, 1), 0) = 0 THEN RAISE EXCEPTION 'Faltam as fotos de antes'; END IF;
    IF coalesce(array_length(NEW.after_paths, 1), 0) = 0 THEN RAISE EXCEPTION 'Faltam as fotos de depois'; END IF;
    FOREACH k IN ARRAY ARRAY['inspection_hatches','filters_placed','vbelts_replaced','dirty_filters'] LOOP
      IF jsonb_typeof(NEW.answers -> k) IS DISTINCT FROM 'boolean' THEN
        RAISE EXCEPTION 'Responda a todas as perguntas (Sim / Não)';
      END IF;
    END LOOP;
    IF NEW.supervisor_name IS NULL THEN RAISE EXCEPTION 'Falta o nome do supervisor'; END IF;
    IF NEW.signature_path IS NULL THEN RAISE EXCEPTION 'Falta a assinatura do supervisor'; END IF;
    NEW.submitted_at := now();
    NEW.submitted_by := auth.uid();
    IF NEW.pdf_path IS NULL THEN RAISE EXCEPTION 'Falta o PDF do relatório'; END IF;
  ELSIF NEW.status = 'rascunho' THEN
    NEW.submitted_at := NULL;
    NEW.submitted_by := NULL;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    NEW.report_number := OLD.report_number;  -- o número nunca muda
  END IF;
  RETURN NEW;
END;
$f$;

CREATE TRIGGER trg_task_delivery_reports_fill
BEFORE INSERT OR UPDATE ON public.task_delivery_reports
FOR EACH ROW EXECUTE FUNCTION public.task_delivery_reports_fill();

-- Histórico da tarefa: só envio e reabertura (os rascunhos não enchem o histórico).
CREATE FUNCTION public.task_delivery_reports_audit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $f$
DECLARE
  v_actor text;
BEGIN
  IF NEW.status IS NOT DISTINCT FROM (CASE WHEN TG_OP = 'UPDATE' THEN OLD.status END) THEN
    RETURN NULL;
  END IF;
  IF NEW.status = 'rascunho' AND TG_OP = 'INSERT' THEN
    RETURN NULL;
  END IF;
  SELECT full_name INTO v_actor FROM public.profiles WHERE id = auth.uid();
  INSERT INTO public.activity_events (company_id, entity_type, entity_id, action, summary, tab, source,
                                      actor_id, actor_name, changes)
  VALUES (NEW.company_id, 'task', NEW.task_id,
          CASE WHEN NEW.status = 'enviado' THEN 'delivery_report_submitted' ELSE 'delivery_report_reopened' END,
          CASE WHEN NEW.status = 'enviado' THEN 'Relatório de entrega enviado' ELSE 'Relatório de entrega reaberto' END,
          'execucao', CASE WHEN auth.uid() IS NULL THEN 'system' ELSE 'user' END, auth.uid(), v_actor,
          jsonb_build_object('report_id', NEW.id,
                             'supervisor_name', NEW.supervisor_name,
                             'fotos_antes', coalesce(array_length(NEW.before_paths, 1), 0),
                             'fotos_depois', coalesce(array_length(NEW.after_paths, 1), 0),
                             'answers', NEW.answers));
  RETURN NULL;
END;
$f$;

CREATE TRIGGER trg_task_delivery_reports_audit
AFTER INSERT OR UPDATE OF status ON public.task_delivery_reports
FOR EACH ROW EXECUTE FUNCTION public.task_delivery_reports_audit();

ALTER TABLE public.task_delivery_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "delivery reports read" ON public.task_delivery_reports
  FOR SELECT TO authenticated
  USING (public.task_delivery_can_access(task_id, company_id));

CREATE POLICY "delivery reports insert" ON public.task_delivery_reports
  FOR INSERT TO authenticated
  WITH CHECK (public.task_delivery_can_access(task_id, company_id)
              AND (status = 'rascunho' OR status = 'enviado'));

CREATE POLICY "delivery reports update" ON public.task_delivery_reports
  FOR UPDATE TO authenticated
  USING (public.is_company_manager(auth.uid(), company_id) OR public.is_super_admin(auth.uid())
         OR (status = 'rascunho' AND EXISTS (SELECT 1 FROM public.tasks t
                                             WHERE t.id = task_id AND t.assigned_to = auth.uid())))
  WITH CHECK (public.task_delivery_can_access(task_id, company_id));

CREATE POLICY "delivery reports delete manager" ON public.task_delivery_reports
  FOR DELETE TO authenticated
  USING (public.is_company_manager(auth.uid(), company_id) OR public.is_super_admin(auth.uid()));

REVOKE ALL ON public.task_delivery_reports FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.task_delivery_reports TO authenticated;
REVOKE ALL ON FUNCTION public.task_delivery_reports_fill() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.task_delivery_reports_audit() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.task_delivery_can_access(uuid,uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.task_delivery_can_write(uuid,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.task_delivery_can_access(uuid,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.task_delivery_can_write(uuid,uuid) TO authenticated;

-- Para o ecrã: a tarefa pede relatório? e em que estado está? (só tarefas
-- que o utilizador pode ver: as suas, ou da empresa se for gestão)
CREATE FUNCTION public.task_delivery_status(_task_ids uuid[])
RETURNS TABLE(task_id uuid, required boolean, status text, report_number integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $f$
  SELECT t.id,
         COALESCE(t.delivery_report_required, c.delivery_report_required, false),
         r.status,
         r.report_number
  FROM public.tasks t
  LEFT JOIN public.clients c ON c.id = t.client_id AND c.company_id = t.company_id
  LEFT JOIN public.task_delivery_reports r ON r.task_id = t.id
  WHERE t.id = ANY(_task_ids)
    AND t.deleted_at IS NULL
    AND public.task_delivery_can_access(t.id, t.company_id)
$f$;
REVOKE ALL ON FUNCTION public.task_delivery_status(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.task_delivery_status(uuid[]) TO authenticated;

-- 4) Ficheiros (fotos, assinatura, PDF) no bucket privado task-delivery
--    (criado antes no ecrã Storage; o tamanho e o tipo são controlados na app:
--    fotos reduzidas a 1600 px em JPEG, assinatura PNG, relatório PDF).

CREATE POLICY "task-delivery read" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'task-delivery'
         AND public.task_delivery_can_access(public._try_uuid((storage.foldername(name))[2]),
                                             public._try_uuid((storage.foldername(name))[1])));

CREATE POLICY "task-delivery insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'task-delivery'
              AND public.task_delivery_can_write(public._try_uuid((storage.foldername(name))[2]),
                                                 public._try_uuid((storage.foldername(name))[1])));

CREATE POLICY "task-delivery delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'task-delivery'
         AND public.task_delivery_can_write(public._try_uuid((storage.foldername(name))[2]),
                                            public._try_uuid((storage.foldername(name))[1])));

COMMIT;

SELECT jsonb_build_object(
  'tabela', to_regclass('public.task_delivery_reports') IS NOT NULL,
  'politicas_tabela', (SELECT count(*) FROM pg_policies WHERE schemaname = 'public' AND tablename = 'task_delivery_reports'),
  'politicas_storage', (SELECT count(*) FROM pg_policies WHERE schemaname = 'storage' AND policyname LIKE 'task-delivery%'),
  'bucket', EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'task-delivery'),
  'clientes_coifa_ligados', (SELECT count(*) FROM public.clients WHERE delivery_report_required)
)::text AS resultado;
