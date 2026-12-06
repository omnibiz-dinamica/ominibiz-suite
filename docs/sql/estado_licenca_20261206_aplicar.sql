-- =====================================================================
-- OmniBiz · 06/12/2026 — Ticket SUP-2026-000353 (estado do usuário)
-- "Os usuários só podem estar ativos ou inativos; precisava de mais um
--  estado: licença (ex.: maternidade) e a data até quando."
--
--  * profiles.status aceita 'licenca' (além de 'ativo'/'inativo').
--    Em licença o colaborador continua ATIVO para tudo o resto (acesso,
--    recibos, folhas, listas); is_active fica true.
--  * Novos campos: leave_type (tipo), leave_start, leave_until, leave_note.
--  * Só a gestão (gestor/owner de uma empresa do colaborador, ou Super
--    Admin) põe ou tira alguém de licença — validado no banco.
--  * Tarefas de um colaborador em licença nesse dia NÃO passam a "ausente"
--    automaticamente (a rotina automática não as marca; a manual continua).
--  * Tarefa diária nova (05:25 UTC): quando a licença acaba (leave_until
--    já passou) o colaborador volta a "ativo" e os gestores são avisados.
--  * Tudo fica no Histórico da ficha (activity_events).
--  * NÃO muda a geração de recorrências nem os seletores de colaboradores;
--    ao criar tarefa para quem está de licença o ecrã pede confirmação.
-- Desfazer: estado_licenca_20261206_desfazer.sql
-- =====================================================================
BEGIN;

-- Cópia da regra atual de status (o desfazer repõe-na).
CREATE TABLE IF NOT EXISTS public._omnibiz_constraint_backup (
  tag text NOT NULL, table_name text NOT NULL, conname text NOT NULL, def text NOT NULL,
  saved_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public._omnibiz_constraint_backup FROM PUBLIC, anon, authenticated;

-- Verificações e troca da regra de status (um só bloco).
DO $guard$
DECLARE n int;
  v_name text;
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public'
             AND table_name = 'profiles' AND column_name = 'leave_type') THEN
    RAISE EXCEPTION 'PARAR: este script já foi aplicado (profiles.leave_type existe). Nada foi alterado.';
  END IF;
  SELECT count(*) INTO n FROM pg_constraint
   WHERE conrelid = 'public.profiles'::regclass AND contype = 'c'
     AND pg_get_constraintdef(oid) ILIKE '%status%' AND pg_get_constraintdef(oid) ILIKE '%inativo%';
  IF n <> 1 THEN
    RAISE EXCEPTION 'PARAR: esperava 1 regra de status em profiles e encontrei %. Nada foi alterado.', n;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public'
                 AND table_name = 'tasks' AND column_name = 'absence_source') THEN
    RAISE EXCEPTION 'PARAR: falta tasks.absence_source. Nada foi alterado.';
  END IF;
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'employee-leave-end-daily') THEN
    RAISE EXCEPTION 'PARAR: a tarefa diária employee-leave-end-daily já existe. Nada foi alterado.';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.activity_events'::regclass AND contype = 'c'
             AND ((pg_get_constraintdef(oid) ILIKE '%(tab%' AND pg_get_constraintdef(oid) NOT ILIKE '%''gestao''%')
               OR (pg_get_constraintdef(oid) ILIKE '%(source%' AND pg_get_constraintdef(oid) NOT ILIKE '%''system''%'))) THEN
    RAISE EXCEPTION 'PARAR: activity_events tem uma regra que não aceita tab=gestao/source=system. Nada foi alterado.';
  END IF;
  IF (SELECT count(*) FROM public.profiles WHERE status IS NOT NULL AND status NOT IN ('ativo', 'inativo')) > 0 THEN
    RAISE EXCEPTION 'PARAR: há perfis com status fora de ativo/inativo. Nada foi alterado.';
  END IF;

  SELECT conname INTO v_name FROM pg_constraint
   WHERE conrelid = 'public.profiles'::regclass AND contype = 'c'
     AND pg_get_constraintdef(oid) ILIKE '%status%' AND pg_get_constraintdef(oid) ILIKE '%inativo%';
  INSERT INTO public._omnibiz_constraint_backup (tag, table_name, conname, def)
  SELECT 'estado_licenca_20261206', 'public.profiles', conname, pg_get_constraintdef(oid)
    FROM pg_constraint WHERE conrelid = 'public.profiles'::regclass AND conname = v_name;
  EXECUTE format('ALTER TABLE public.profiles DROP CONSTRAINT %I', v_name);
END
$guard$;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_status_check
    CHECK (status IS NULL OR status IN ('ativo', 'inativo', 'licenca')),
  ADD COLUMN leave_type text,
  ADD COLUMN leave_start date,
  ADD COLUMN leave_until date,
  ADD COLUMN leave_note text,
  ADD CONSTRAINT profiles_leave_type_check CHECK (leave_type IS NULL OR leave_type IN
    ('maternidade', 'paternidade', 'parental', 'baixa', 'acidente_trabalho', 'sem_vencimento', 'outra')),
  ADD CONSTRAINT profiles_leave_dates_check CHECK (leave_until IS NULL OR leave_start IS NULL OR leave_until >= leave_start),
  ADD CONSTRAINT profiles_leave_required_check CHECK (status IS DISTINCT FROM 'licenca' OR (leave_type IS NOT NULL AND leave_start IS NOT NULL));
COMMENT ON COLUMN public.profiles.leave_type IS 'SUP-353: tipo de licença quando status = licenca.';
COMMENT ON COLUMN public.profiles.leave_until IS 'SUP-353: último dia da licença (vazio = sem data prevista).';

CREATE FUNCTION public._profiles_leave_label(_type text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $f$
  SELECT CASE _type
    WHEN 'maternidade' THEN 'Licença de maternidade' WHEN 'paternidade' THEN 'Licença de paternidade'
    WHEN 'parental' THEN 'Licença parental' WHEN 'baixa' THEN 'Baixa'
    WHEN 'acidente_trabalho' THEN 'Acidente de trabalho' WHEN 'sem_vencimento' THEN 'Licença sem vencimento'
    ELSE 'Licença' END
$f$;

-- Antes de gravar: só a gestão mexe na licença; ao sair da licença limpa os campos.
CREATE FUNCTION public._profiles_leave_before()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $f$
DECLARE v_uid uuid := auth.uid();
BEGIN
  IF NEW.status = 'licenca' THEN
    NEW.is_active := true;
  ELSIF OLD.status = 'licenca' THEN
    NEW.leave_type := NULL; NEW.leave_start := NULL; NEW.leave_until := NULL; NEW.leave_note := NULL;
  END IF;
  IF NEW.status IS DISTINCT FROM 'licenca' AND (NEW.leave_type IS NOT NULL OR NEW.leave_start IS NOT NULL
     OR NEW.leave_until IS NOT NULL OR NEW.leave_note IS NOT NULL) THEN
    NEW.leave_type := NULL; NEW.leave_start := NULL; NEW.leave_until := NULL; NEW.leave_note := NULL;
  END IF;
  NEW.leave_note := nullif(btrim(coalesce(NEW.leave_note, '')), '');

  IF v_uid IS NOT NULL
     AND (NEW.status = 'licenca' OR OLD.status = 'licenca')
     AND (NEW.status IS DISTINCT FROM OLD.status OR NEW.leave_type IS DISTINCT FROM OLD.leave_type
          OR NEW.leave_start IS DISTINCT FROM OLD.leave_start OR NEW.leave_until IS DISTINCT FROM OLD.leave_until
          OR NEW.leave_note IS DISTINCT FROM OLD.leave_note)
     AND NOT public.is_super_admin(v_uid)
     AND NOT EXISTS (SELECT 1 FROM public.user_roles ur
                      WHERE ur.user_id = NEW.id AND public.is_company_manager(v_uid, ur.company_id)) THEN
    RAISE EXCEPTION 'leave_not_allowed' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$f$;

CREATE TRIGGER trg_profiles_leave_before
BEFORE UPDATE OF status, is_active, leave_type, leave_start, leave_until, leave_note ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public._profiles_leave_before();

-- Depois de gravar: evento no Histórico da ficha (em cada empresa do colaborador).
CREATE FUNCTION public._profiles_leave_after()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $f$
DECLARE
  v_summary text;
  v_action text;
  v_actor text;
BEGIN
  IF NEW.status = 'licenca' AND (OLD.status IS DISTINCT FROM 'licenca' OR NEW.leave_type IS DISTINCT FROM OLD.leave_type
       OR NEW.leave_start IS DISTINCT FROM OLD.leave_start OR NEW.leave_until IS DISTINCT FROM OLD.leave_until) THEN
    v_action := CASE WHEN OLD.status = 'licenca' THEN 'employee_leave_updated' ELSE 'employee_leave_started' END;
    v_summary := CASE WHEN OLD.status = 'licenca' THEN 'Licença alterada: ' ELSE 'Em licença: ' END
      || public._profiles_leave_label(NEW.leave_type)
      || ' desde ' || to_char(NEW.leave_start, 'DD/MM/YYYY')
      || coalesce(' até ' || to_char(NEW.leave_until, 'DD/MM/YYYY'), ' (sem data de fim)');
  ELSIF OLD.status = 'licenca' AND NEW.status IS DISTINCT FROM 'licenca' THEN
    v_action := 'employee_leave_ended';
    v_summary := 'Fim da licença: ' || public._profiles_leave_label(OLD.leave_type)
      || ' — passa a ' || CASE WHEN NEW.status = 'inativo' THEN 'inativo' ELSE 'ativo' END
      || CASE WHEN auth.uid() IS NULL THEN ' (automático, data de fim passou)' ELSE '' END;
  ELSE
    RETURN NEW;
  END IF;
  SELECT full_name INTO v_actor FROM public.profiles WHERE id = auth.uid();
  INSERT INTO public.activity_events (company_id, entity_type, entity_id, action, summary, tab, source,
                                      actor_id, actor_name, changes)
  SELECT DISTINCT ur.company_id, 'employee', NEW.id, v_action, v_summary, 'gestao',
         CASE WHEN auth.uid() IS NULL THEN 'system' ELSE 'user' END, auth.uid(), v_actor,
         jsonb_build_object('leave_type', coalesce(NEW.leave_type, OLD.leave_type),
                            'leave_start', coalesce(NEW.leave_start, OLD.leave_start),
                            'leave_until', coalesce(NEW.leave_until, OLD.leave_until),
                            'status_from', OLD.status, 'status_to', NEW.status)
    FROM public.user_roles ur WHERE ur.user_id = NEW.id AND ur.company_id IS NOT NULL;
  RETURN NEW;
END;
$f$;

CREATE TRIGGER trg_profiles_leave_after
AFTER UPDATE OF status, leave_type, leave_start, leave_until ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public._profiles_leave_after();

-- Em licença nesse dia → a rotina automática não marca "ausente".
CREATE FUNCTION public._tasks_skip_auto_absent_on_leave()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $f$
DECLARE v_day date;
BEGIN
  IF NEW.status = 'ausente' AND OLD.status IS DISTINCT FROM 'ausente'
     AND NEW.absence_source = 'automatica' AND NEW.assigned_to IS NOT NULL THEN
    -- horários das tarefas são "hora de parede" guardada em UTC
    v_day := coalesce(NEW.recurrence_date, (NEW.scheduled_for AT TIME ZONE 'UTC')::date,
                      (NEW.due_at AT TIME ZONE 'UTC')::date);
    IF v_day IS NOT NULL AND EXISTS (
         SELECT 1 FROM public.profiles p
          WHERE p.id = NEW.assigned_to AND p.status = 'licenca'
            AND v_day >= p.leave_start AND (p.leave_until IS NULL OR v_day <= p.leave_until)) THEN
      RETURN NULL;  -- deixa a tarefa como estava
    END IF;
  END IF;
  RETURN NEW;
END;
$f$;

CREATE TRIGGER trg_tasks_skip_auto_absent_on_leave
BEFORE UPDATE OF status ON public.tasks
FOR EACH ROW EXECUTE FUNCTION public._tasks_skip_auto_absent_on_leave();

-- Tarefa diária: fim da licença → volta a ativo e avisa os gestores.
CREATE FUNCTION public.profiles_end_expired_leaves()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $f$
DECLARE
  v_p record;
  v_mgr record;
  v_count int := 0;
BEGIN
  FOR v_p IN
    SELECT id, full_name, leave_type, leave_until FROM public.profiles
     WHERE status = 'licenca' AND leave_until IS NOT NULL AND leave_until < current_date
     FOR UPDATE
  LOOP
    UPDATE public.profiles SET status = 'ativo', is_active = true WHERE id = v_p.id;
    FOR v_mgr IN SELECT DISTINCT m.user_id, m.company_id
                   FROM public.user_roles e
                   JOIN public.user_roles m ON m.company_id = e.company_id AND m.role IN ('manager', 'owner')
                  WHERE e.user_id = v_p.id AND m.user_id <> v_p.id LOOP
      PERFORM public._notify(v_mgr.company_id, v_mgr.user_id, NULL,
        'manager_message'::public.notification_event,
        'Fim de licença',
        coalesce(v_p.full_name, 'Colaborador') || ': ' || public._profiles_leave_label(v_p.leave_type)
          || ' terminou em ' || to_char(v_p.leave_until, 'DD/MM/YYYY') || '. Passou a ativo.',
        'media'::public.notification_priority,
        jsonb_build_object('kind', 'leave_ended', 'user_id', v_p.id,
                           'link', '/app/equipe?employee=' || v_p.id));
    END LOOP;
    v_count := v_count + 1;
  END LOOP;
  RETURN v_count;
END;
$f$;

REVOKE ALL ON FUNCTION public._profiles_leave_before() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._profiles_leave_after() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._tasks_skip_auto_absent_on_leave() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.profiles_end_expired_leaves() FROM PUBLIC, anon, authenticated;

SELECT cron.schedule('employee-leave-end-daily', '25 5 * * *', 'SELECT public.profiles_end_expired_leaves();');

COMMIT;

SELECT jsonb_build_object(
  'regra_status', (SELECT pg_get_constraintdef(oid) FROM pg_constraint
                    WHERE conrelid = 'public.profiles'::regclass AND conname = 'profiles_status_check'),
  'colunas_licenca', (SELECT count(*) FROM information_schema.columns WHERE table_schema = 'public'
                       AND table_name = 'profiles' AND column_name LIKE 'leave_%'),
  'tarefa_diaria', (SELECT jsonb_build_object('job', jobname, 'horario', schedule) FROM cron.job
                     WHERE jobname = 'employee-leave-end-daily')
)::text AS resultado;
