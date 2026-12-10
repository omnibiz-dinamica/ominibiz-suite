-- Passo 4 · Corrigir ponto batido errado — DIAGNÓSTICO (só leitura, não altera nada)
-- Traz as definições reais do banco publicado antes de escrever o SQL de escrita.
-- Resultado: uma linha por item (secao, nome, detalhe).

SELECT 'funcao' AS secao, p.proname AS nome, pg_get_functiondef(p.oid) AS detalhe
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname IN ('punch_admin_void_for_redo','punch_admin_update','punch_audit_list','effective_minutes_round')

UNION ALL
SELECT 'coluna_time_entries', column_name, data_type || COALESCE(' default ' || column_default, '') || CASE WHEN is_nullable = 'NO' THEN ' NOT NULL' ELSE '' END
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'time_entries'

UNION ALL
SELECT 'check_time_entries', conname, pg_get_constraintdef(oid)
FROM pg_constraint
WHERE conrelid = 'public.time_entries'::regclass AND contype IN ('c','u','x')

UNION ALL
SELECT 'trigger_time_entries', tgname, pg_get_triggerdef(oid)
FROM pg_trigger
WHERE tgrelid = 'public.time_entries'::regclass AND NOT tgisinternal

UNION ALL
SELECT 'enum_' || t.typname, e.enumlabel, e.enumsortorder::text
FROM pg_type t JOIN pg_enum e ON e.enumtypid = t.oid
WHERE t.typname IN ('timesheet_status','notification_event')

UNION ALL
SELECT 'colunas_' || table_name, string_agg(column_name || ':' || data_type, ', ' ORDER BY ordinal_position), NULL
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN ('time_entry_audit','punch_audit','time_entries_audit','notifications','timesheet_periods')
GROUP BY table_name

UNION ALL
SELECT 'folhas_por_estado', status::text, count(*)::text
FROM public.timesheet_periods
GROUP BY status

UNION ALL
SELECT 'pontos_anulados', 'total', count(*)::text
FROM public.time_entries WHERE voided_at IS NOT NULL;
