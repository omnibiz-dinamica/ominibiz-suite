/**
 * 06/12/2026 — SUP-2026-000352: documentos do colaborador com histórico.
 *  - Os documentos da ficha (CC/TR, passaporte, carta, A1, cartão de saúde)
 *    continuam a ser editados no formulário acima; ao trocar o número (ou a
 *    validade de um documento já caducado) o anterior fica aqui no histórico.
 *  - Limosa (início, fim, cancelada) e "outro documento" registam-se aqui.
 *  - Nada se apaga: cancela-se, com data e motivo. Tudo fica no Histórico.
 * Regras e auditoria no banco: docs/sql/documentos_colaborador_historico_20261206_aplicar.sql
 */
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ban, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  documentLabel,
  documentState,
  groupDocuments,
  validateNewDocument,
  type EmployeeDocument,
  type NewDocumentInput,
} from "@/lib/employee-documents";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const table = () => (supabase as any).from("employee_documents");

const fmt = (d: string | null) => (d ? d.split("-").reverse().join("/") : "—");

const STATE_BADGE: Record<string, { label: string; className: string }> = {
  valido: { label: "Válido", className: "bg-green-100 text-green-800" },
  caducado: { label: "Caducado", className: "bg-amber-100 text-amber-900" },
  substituido: { label: "Substituído", className: "bg-muted text-muted-foreground" },
  cancelado: { label: "Cancelado", className: "bg-red-100 text-red-800" },
  sem_validade: { label: "Sem validade", className: "bg-muted text-muted-foreground" },
};

export function EmployeeDocumentsPanel({
  userId,
  companyId,
  canEdit,
}: {
  userId: string;
  companyId: string;
  canEdit: boolean;
}) {
  const qc = useQueryClient();
  const key = ["employee-documents", userId];
  const docsQ = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await table()
        .select(
          "id, doc_type, doc_label, number, valid_from, valid_until, status, cancelled_at, cancel_reason, notes, source, created_at",
        )
        .eq("profile_id", userId)
        .order("created_at", { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []) as EmployeeDocument[];
    },
  });

  const [adding, setAdding] = useState<"limosa" | "other" | null>(null);
  const [form, setForm] = useState<NewDocumentInput>({ doc_type: "limosa" });
  const [cancelling, setCancelling] = useState<EmployeeDocument | null>(null);
  const [cancelReason, setCancelReason] = useState("");

  const refresh = () => {
    qc.invalidateQueries({ queryKey: key });
    qc.invalidateQueries({ queryKey: ["employee-history"] });
  };

  const addMut = useMutation({
    mutationFn: async (input: NewDocumentInput) => {
      const errors = validateNewDocument(input);
      if (errors.length > 0) throw new Error(errors.join(" "));
      const { error } = await table().insert({
        company_id: companyId,
        profile_id: userId,
        doc_type: input.doc_type,
        doc_label: input.doc_label || null,
        number: input.number || null,
        valid_from: input.valid_from || null,
        valid_until: input.valid_until || null,
        notes: input.notes || null,
        source: "manual",
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      toast.success("Documento registado.");
      setAdding(null);
      refresh();
    },
    onError: (e) => toast.error((e as Error).message),
  });

  const cancelMut = useMutation({
    mutationFn: async ({ doc, reason }: { doc: EmployeeDocument; reason: string }) => {
      if (reason.trim().length < 3) throw new Error("Escreva o motivo do cancelamento.");
      const { error } = await table()
        .update({ status: "cancelado", cancel_reason: reason.trim() })
        .eq("id", doc.id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      toast.success("Documento cancelado. Continua no histórico.");
      setCancelling(null);
      setCancelReason("");
      refresh();
    },
    onError: (e) => toast.error((e as Error).message),
  });

  if (docsQ.isLoading) return <p className="text-sm text-muted-foreground">A carregar documentos…</p>;
  if (docsQ.isError) {
    const msg = (docsQ.error as Error).message;
    // Antes de o SQL do SUP-352 ser aplicado, a tabela não existe: avisa sem assustar.
    if (/employee_documents/.test(msg) && /exist|schema cache|not find/i.test(msg))
      return (
        <p className="text-sm text-muted-foreground" data-testid="employee-documents-not-ready">
          Histórico de documentos e Limosa ainda não estão ativos neste sistema.
        </p>
      );
    return <p className="text-sm text-destructive">Não foi possível carregar o histórico de documentos ({msg}).</p>;
  }

  const groups = groupDocuments(docsQ.data ?? []);
  const startAdd = (t: "limosa" | "other") => {
    setForm({ doc_type: t });
    setAdding(t);
  };

  return (
    <section className="space-y-4 rounded-xl border border-border p-4" data-testid="employee-documents-panel">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold">Limosa, outros documentos e histórico</h3>
          <p className="text-xs text-muted-foreground">
            Ao trocar o número de um documento acima (ex.: TR novo), o anterior fica aqui como substituído.
          </p>
        </div>
        {canEdit && (
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => startAdd("limosa")} data-testid="doc-add-limosa">
              <Plus className="mr-1 h-4 w-4" /> Limosa
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => startAdd("other")} data-testid="doc-add-other">
              <Plus className="mr-1 h-4 w-4" /> Outro documento
            </Button>
          </div>
        )}
      </div>

      {adding && (
        <div className="grid gap-3 rounded-lg border border-dashed border-primary/50 p-3 sm:grid-cols-2" data-testid="doc-add-form">
          {adding === "other" && (
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Nome do documento *</Label>
              <Input
                value={form.doc_label ?? ""}
                placeholder="Ex.: Certificado VCA"
                onChange={(e) => setForm((f) => ({ ...f, doc_label: e.target.value }))}
              />
            </div>
          )}
          <div className="space-y-1.5">
            <Label>{adding === "limosa" ? "Nº da declaração Limosa" : "Número"}</Label>
            <Input value={form.number ?? ""} onChange={(e) => setForm((f) => ({ ...f, number: e.target.value }))} />
          </div>
          <div className="space-y-1.5">
            <Label>Observação</Label>
            <Input value={form.notes ?? ""} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} />
          </div>
          <div className="space-y-1.5">
            <Label>{adding === "limosa" ? "Data de início *" : "Válido desde"}</Label>
            <Input
              type="date"
              value={form.valid_from ?? ""}
              onChange={(e) => setForm((f) => ({ ...f, valid_from: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label>{adding === "limosa" ? "Data de fim *" : "Válido até"}</Label>
            <Input
              type="date"
              value={form.valid_until ?? ""}
              onChange={(e) => setForm((f) => ({ ...f, valid_until: e.target.value }))}
            />
          </div>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setAdding(null)} disabled={addMut.isPending}>
              Cancelar
            </Button>
            <Button type="button" size="sm" onClick={() => addMut.mutate(form)} disabled={addMut.isPending} data-testid="doc-add-save">
              {addMut.isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
              Registar
            </Button>
          </div>
        </div>
      )}

      {groups.length === 0 && !adding && (
        <p className="text-sm text-muted-foreground">Ainda não há documentos registados.</p>
      )}

      {groups.map((g) => (
        <div key={g.key} className="space-y-1">
          <p className="text-xs font-semibold uppercase text-muted-foreground">{g.title}</p>
          <ul className="divide-y divide-border rounded-lg border border-border">
            {g.docs.map((d) => {
              const st = STATE_BADGE[documentState(d)];
              return (
                <li key={d.id} className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
                  <span className="min-w-0 flex-1">
                    <span className="font-medium">{documentLabel(d)}</span>
                    {d.number && <span className="text-muted-foreground"> · {d.number}</span>}
                    <span className="block text-xs text-muted-foreground">
                      {d.valid_from ? `${fmt(d.valid_from)} → ` : "Validade: "}
                      {fmt(d.valid_until)}
                      {d.status === "cancelado" &&
                        ` · cancelado em ${fmt(d.cancelled_at)}${d.cancel_reason ? ` (${d.cancel_reason})` : ""}`}
                      {d.notes && ` · ${d.notes}`}
                    </span>
                  </span>
                  <Badge variant="secondary" className={st.className}>
                    {st.label}
                  </Badge>
                  {canEdit && d.status === "ativo" && (d.doc_type === "limosa" || d.doc_type === "other") && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 text-xs text-destructive"
                      onClick={() => {
                        setCancelling(d);
                        setCancelReason("");
                      }}
                      data-testid="doc-cancel"
                    >
                      <Ban className="mr-1 h-3.5 w-3.5" /> Cancelar
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}

      {cancelling && (
        <div className="space-y-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3" data-testid="doc-cancel-form">
          <p className="text-sm font-medium">
            Cancelar {documentLabel(cancelling)}
            {cancelling.number ? ` · ${cancelling.number}` : ""}? Continua no histórico como cancelado.
          </p>
          <Input value={cancelReason} placeholder="Motivo (obrigatório)" onChange={(e) => setCancelReason(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setCancelling(null)} disabled={cancelMut.isPending}>
              Voltar
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={cancelMut.isPending}
              onClick={() => cancelMut.mutate({ doc: cancelling, reason: cancelReason })}
            >
              {cancelMut.isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
              Confirmar cancelamento
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
