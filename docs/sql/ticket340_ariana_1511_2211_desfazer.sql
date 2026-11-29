-- OmniBiz · 29/11/2026 — DESFAZER ticket 340 (repõe ponto e tarefas como estavam)
BEGIN;
DO $guard$ BEGIN
  IF to_regclass('public._bkp_ticket340_20261129') IS NULL THEN
    RAISE EXCEPTION 'PARAR: backup não encontrado. Nada foi alterado.';
  END IF;
END $guard$;
UPDATE public.time_entries te SET task_id = (b.row->>'task_id')::uuid, origin = b.row->>'origin',
  last_edited_by = (b.row->>'last_edited_by')::uuid, last_edited_at = (b.row->>'last_edited_at')::timestamptz,
  last_edit_reason = b.row->>'last_edit_reason', updated_at = now()
FROM public._bkp_ticket340_20261129 b WHERE b.kind = 'time_entry' AND te.id = (b.row->>'id')::uuid;
UPDATE public.tasks t SET status = (b.row->>'status')::public.task_status,
  started_at = (b.row->>'started_at')::timestamptz, completed_at = (b.row->>'completed_at')::timestamptz, updated_at = now()
FROM public._bkp_ticket340_20261129 b WHERE b.kind = 'task' AND t.id = (b.row->>'id')::uuid;
DELETE FROM public.time_entries_audit WHERE time_entry_id = '3c9a9984-9747-42b2-9403-fa6bc333019a'
  AND reason LIKE 'Correcao ticket 340:%';
DROP TABLE public._bkp_ticket340_20261129;
COMMIT;
