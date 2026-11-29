-- OmniBiz · 29/11/2026 — DESFAZER: remove a função e a política (anexos já apagados não voltam)
BEGIN;
DROP POLICY IF EXISTS "uploader delete own support attachment object" ON storage.objects;
DROP FUNCTION IF EXISTS public.support_delete_attachment(uuid);
COMMIT;
