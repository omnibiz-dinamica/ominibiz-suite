/**
 * OmniBiz · 06/12/2026 — SUP-2026-000355: "Documentos a renovar" no Perfil.
 *
 * O colaborador vê os seus documentos em vigor que a gestão pediu para
 * renovar ou que caducam nos próximos 30 dias (ou já caducaram) e envia o
 * documento renovado. O ficheiro vai para employee-docs/<empresa>/<o próprio>/
 * (a política do bucket só deixa escrever na própria pasta) e a função
 * employee_document_submit regista-o nos Anexos da ficha (só para a gestão),
 * marca o documento como "enviado" e avisa os gestores.
 * Sem pedidos nem documentos a caducar, o cartão não aparece.
 */
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  daysUntil,
  documentLabel,
  documentsToRenewForEmployee,
  expiryText,
  renewalErrorMessage,
  renewalUploadPath,
  type EmployeeDocument,
  type RenewalFields,
} from "@/lib/employee-documents";
import { tr } from "@/i18n";

type MyDoc = EmployeeDocument & RenewalFields & { company_id: string };

const MAX_BYTES = 15 * 1024 * 1024;
const fmt = (d: string | null | undefined) =>
  d ? d.slice(0, 10).split("-").reverse().join("/") : "—";

export function RenewDocumentsCard() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const key = ["my-documents-to-renew", user?.id];

  const docsQ = useQuery({
    queryKey: key,
    enabled: !!user?.id,
    queryFn: async (): Promise<MyDoc[]> => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase as any)
        .from("employee_documents")
        .select(
          "id, company_id, doc_type, doc_label, number, valid_from, valid_until, status, cancelled_at, cancel_reason, notes, source, created_at, renewal_requested_at, renewal_note, submitted_at, submitted_attachment_id, submitted_note",
        )
        .eq("profile_id", user!.id)
        .eq("status", "ativo");
      // Antes do SQL do SUP-352/355 a tabela/colunas não existem: o cartão simplesmente não aparece.
      if (error) {
        if (
          /employee_documents|renewal_requested_at|submitted_|schema cache|does not exist/i.test(
            error.message,
          )
        )
          return [];
        throw new Error(error.message);
      }
      return documentsToRenewForEmployee((data ?? []) as MyDoc[]);
    },
  });

  const [files, setFiles] = useState<Record<string, File | null>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});

  const submit = useMutation({
    mutationFn: async (doc: MyDoc) => {
      const file = files[doc.id];
      if (!file) throw new Error(tr("Escolha o ficheiro do documento renovado."));
      if (file.size > MAX_BYTES)
        throw new Error(tr("O ficheiro é demasiado grande (máximo 15 MB)."));
      const path = renewalUploadPath(doc.company_id, user!.id, file.name);
      const up = await supabase.storage
        .from("employee-docs")
        .upload(path, file, { contentType: file.type || undefined });
      if (up.error) throw new Error(up.error.message);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { error } = await (supabase.rpc as any)("employee_document_submit", {
        _document_id: doc.id,
        _storage_path: path,
        _file_name: file.name,
        _mime_type: file.type || null,
        _size_bytes: file.size,
        _note: (notes[doc.id] ?? "").trim() || null,
      });
      if (error) {
        await supabase.storage.from("employee-docs").remove([path]);
        throw new Error(renewalErrorMessage(error.message));
      }
    },
    onSuccess: (_r, doc) => {
      toast.success(tr("Documento enviado. A gestão foi avisada."));
      setFiles((f) => ({ ...f, [doc.id]: null }));
      setNotes((n) => ({ ...n, [doc.id]: "" }));
      qc.invalidateQueries({ queryKey: key });
    },
    onError: (e) => toast.error((e as Error).message),
  });

  const docs = docsQ.data ?? [];
  if (docsQ.isError)
    return (
      <div className="rounded-2xl border border-border bg-card p-6 text-sm text-destructive">
        {tr("Não foi possível carregar os documentos a renovar.")}
      </div>
    );
  if (docsQ.isLoading || docs.length === 0) return null;

  return (
    <div
      className="rounded-2xl border border-amber-300 bg-amber-50/40 p-6"
      data-testid="renew-documents-card"
    >
      <h2 className="font-display text-lg font-semibold">{tr("Documentos a renovar")}</h2>
      <p className="mt-1 text-xs text-muted-foreground">
        {tr(
          "Envie aqui o documento renovado (foto ou PDF). A gestão confere e atualiza a validade na sua ficha.",
        )}
      </p>
      <ul className="mt-4 space-y-3">
        {docs.map((d) => {
          const left = daysUntil(d.valid_until);
          const sending = submit.isPending && submit.variables?.id === d.id;
          return (
            <li
              key={d.id}
              className="rounded-xl border border-border bg-card p-3"
              data-testid="renew-document-item"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-medium">{documentLabel(d)}</div>
                  <div className="text-xs text-muted-foreground">
                    {tr("Válido até")} {fmt(d.valid_until)}
                    {left !== null && ` · ${expiryText(left)}`}
                  </div>
                  {d.renewal_requested_at && (
                    <div className="text-xs text-amber-800">
                      {tr("A gestão pediu a renovação em")} {fmt(d.renewal_requested_at)}
                      {d.renewal_note ? ` · ${d.renewal_note}` : ""}
                    </div>
                  )}
                </div>
                {d.submitted_at && (
                  <span className="inline-flex items-center gap-1 text-xs text-emerald-700">
                    <CheckCircle2 className="h-4 w-4" /> {tr("Enviado em")} {fmt(d.submitted_at)}
                  </span>
                )}
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                <Input
                  type="file"
                  accept="image/*,application/pdf"
                  onChange={(e) => setFiles((f) => ({ ...f, [d.id]: e.target.files?.[0] ?? null }))}
                  data-testid="renew-document-file"
                />
                <Input
                  value={notes[d.id] ?? ""}
                  maxLength={500}
                  placeholder={tr("Nota (opcional)")}
                  onChange={(e) => setNotes((n) => ({ ...n, [d.id]: e.target.value }))}
                />
                <Button
                  type="button"
                  disabled={!files[d.id] || submit.isPending}
                  onClick={() => submit.mutate(d)}
                  data-testid="renew-document-send"
                >
                  {sending ? (
                    <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="mr-1 h-4 w-4" />
                  )}
                  {d.submitted_at ? tr("Enviar outro") : tr("Enviar")}
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
