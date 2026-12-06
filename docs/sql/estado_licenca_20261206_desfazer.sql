-- OmniBiz · DESFAZER estado_licenca_20261206_aplicar.sql (SUP-2026-000353)
-- Quem estiver "em licença" volta a "ativo"; apaga os campos de licença, os
-- triggers, a tarefa diária e repõe a regra de status antiga (ativo/inativo).
-- Os eventos já gravados no Histórico ficam.
BEGIN;
DO $guard$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._omnibiz_constraint_backup WHERE tag = 'estado_licenca_20261206') THEN
    RAISE EXCEPTION 'PARAR: não encontrei a cópia da regra de status (o aplicar não correu?). Nada foi alterado.';
  END IF;
END
$guard$;

SELECT cron.unschedule('employee-leave-end-daily') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'employee-leave-end-daily');

DROP TRIGGER IF EXISTS trg_tasks_skip_auto_absent_on_leave ON public.tasks;
DROP TRIGGER IF EXISTS trg_profiles_leave_after ON public.profiles;
DROP TRIGGER IF EXISTS trg_profiles_leave_before ON public.profiles;

UPDATE public.profiles SET status = 'ativo', is_active = true WHERE status = 'licenca';

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_leave_required_check,
  DROP CONSTRAINT IF EXISTS profiles_leave_dates_check,
  DROP CONSTRAINT IF EXISTS profiles_leave_type_check,
  DROP CONSTRAINT IF EXISTS profiles_status_check,
  DROP COLUMN IF EXISTS leave_type,
  DROP COLUMN IF EXISTS leave_start,
  DROP COLUMN IF EXISTS leave_until,
  DROP COLUMN IF EXISTS leave_note;

DO $restore$
DECLARE b record;
BEGIN
  SELECT conname, def INTO b FROM public._omnibiz_constraint_backup WHERE tag = 'estado_licenca_20261206' LIMIT 1;
  EXECUTE format('ALTER TABLE public.profiles ADD CONSTRAINT %I %s', b.conname, b.def);
END
$restore$;

DROP FUNCTION IF EXISTS public.profiles_end_expired_leaves();
DROP FUNCTION IF EXISTS public._tasks_skip_auto_absent_on_leave();
DROP FUNCTION IF EXISTS public._profiles_leave_after();
DROP FUNCTION IF EXISTS public._profiles_leave_before();
DROP FUNCTION IF EXISTS public._profiles_leave_label(text);

DELETE FROM public._omnibiz_constraint_backup WHERE tag = 'estado_licenca_20261206';
COMMIT;

SELECT jsonb_build_object(
  'regra_status', (SELECT string_agg(pg_get_constraintdef(oid), ' | ') FROM pg_constraint
                    WHERE conrelid = 'public.profiles'::regclass AND contype = 'c' AND pg_get_constraintdef(oid) ILIKE '%inativo%'),
  'colunas_licenca', (SELECT count(*) FROM information_schema.columns WHERE table_schema = 'public'
                       AND table_name = 'profiles' AND column_name LIKE 'leave_%'),
  'tarefa_diaria_apagada', NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'employee-leave-end-daily')
)::text AS resultado;
