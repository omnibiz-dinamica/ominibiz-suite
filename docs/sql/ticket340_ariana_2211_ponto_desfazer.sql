-- OmniBiz · 29/11/2026 — DESFAZER ticket 340 parte 2 (apaga o ponto criado e volta 22/11 a pendente)
BEGIN;
DO $guard$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.time_entries WHERE last_edit_reason LIKE 'Correcao ticket 340 parte 2:%') THEN
    RAISE EXCEPTION 'PARAR: a parte 2 não está aplicada. Nada foi alterado.';
  END IF;
END $guard$;
DELETE FROM public.time_entries_audit
WHERE time_entry_id IN (SELECT id FROM public.time_entries WHERE last_edit_reason LIKE 'Correcao ticket 340 parte 2:%');
DELETE FROM public.time_entries WHERE last_edit_reason LIKE 'Correcao ticket 340 parte 2:%';
UPDATE public.tasks SET status = 'pendente', started_at = NULL, completed_at = NULL, updated_at = now()
WHERE id = 'd34938df-b27a-4ed1-8b3a-bc32bb5903fa';
COMMIT;
