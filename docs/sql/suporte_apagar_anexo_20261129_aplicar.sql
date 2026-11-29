-- OmniBiz · 29/11/2026 — Ticket 345: apagar anexo enviado por engano num ticket
-- Quem enviou o anexo (ou o Super Admin) pode apagá-lo. Fica registado na
-- timeline do ticket ("Anexo removido") com o nome do arquivo.
-- Desfazer: suporte_apagar_anexo_20261129_desfazer.sql
BEGIN;

DO $$
BEGIN
  IF to_regprocedure('public.support_delete_attachment(uuid)') IS NOT NULL THEN
    RAISE EXCEPTION 'PARAR: support_delete_attachment já existe. Nada foi alterado.';
  END IF;
  IF to_regprocedure('public.support_ticket_log_event(uuid, uuid, text, jsonb, jsonb, jsonb)') IS NULL THEN
    RAISE EXCEPTION 'PARAR: support_ticket_log_event não existe. Nada foi alterado.';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects'
             AND policyname = 'uploader delete own support attachment object') THEN
    RAISE EXCEPTION 'PARAR: a política de storage já existe. Nada foi alterado.';
  END IF;
END
$$;

CREATE FUNCTION public.support_delete_attachment(_attachment_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  att public.support_ticket_attachments%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO att FROM public.support_ticket_attachments WHERE id = _attachment_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'attachment_not_found' USING ERRCODE = 'P0002';
  END IF;
  IF NOT (att.uploaded_by = auth.uid() OR public.is_super_admin(auth.uid())) THEN
    RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501';
  END IF;

  DELETE FROM public.support_ticket_attachments WHERE id = att.id;

  PERFORM public.support_ticket_log_event(
    att.ticket_id, att.company_id, 'attachment_deleted',
    jsonb_build_object('attachment_id', att.id, 'file_name', att.file_name,
                       'size_bytes', att.size_bytes, 'storage_path', att.storage_path,
                       'uploaded_by', att.uploaded_by, 'uploaded_at', att.created_at),
    NULL,
    '{}'::jsonb
  );

  RETURN att.storage_path;
END;
$$;

REVOKE ALL ON FUNCTION public.support_delete_attachment(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.support_delete_attachment(uuid) TO authenticated;

-- O arquivo no storage é apagado pelo próprio utilizador que o enviou.
CREATE POLICY "uploader delete own support attachment object" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'support-ticket-attachments' AND owner_id = auth.uid()::text);

SELECT 'ok' AS resultado,
       to_regprocedure('public.support_delete_attachment(uuid)') IS NOT NULL AS funcao_criada,
       EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects'
               AND policyname = 'uploader delete own support attachment object') AS politica_criada;

COMMIT;
