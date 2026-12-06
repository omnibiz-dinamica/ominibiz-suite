/**
 * 06/12/2026 — SUP-2026-000352: documentos do colaborador com histórico.
 *  - Os documentos da ficha (CC/TR, passaporte, carta, A1, cartão de saúde)
 *    continuam a ser editados no formulário acima; ao trocar o número (ou a
 *    validade de um documento já caducado) o anterior fica aqui no histórico.
 *  - Limosa (início, fim, cancelada) e "outro documento" registam-se aqui.
 *  - Nada se apaga: cancela-se, com data e motivo. Tudo fica no Histórico.
 * Regras e auditoria no banco: docs/sql/documentos_colaborador_historico_20261206_aplicar.sql
 *
 * SUP-2026-000355: documentos em vigor mostram quanto falta para caducar;
 * a gestão pode "Pedir renovação" (avisando o colaborador), renovar a
 * Limosa/outro documento e abrir o ficheiro que o colaborador enviou.
 * Regras: docs/sql/documentos_caducar_20261206_aplicar.sql
 */
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ban, FileText, Loader2, Plus, RefreshCw, Send } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  daysUntil,
  documentLabel,
  documentState,
  expiryLevel,
  expiryText,
  groupDocuments,
  renewalErrorMessage,
  renewalState,
  renewsInPanel,
  validateNewDocument,
  validateRenewal,
  type EmployeeDocument,
  type NewDocumentInput,
  type RenewalFields,
  type RenewInput,
} from "@/lib/employee-documents";

type PanelDocument = EmployeeDocument & RenewalFields;

const BASE_COLUMNS =
  "id, doc_type, doc_label, number, valid_from, valid_until, status, cancelled_at, cancel_reason, notes, source, created_at";
const RENEWAL_COLUMNS =
  "renewal_requested_at, renewal_note, submitted_at, submitted_attachment_id, submitted_note";

const EXPIRY_BADGE: Record<string, string> = {
  caducado: "bg-red-100 text-red-800",
  "30": "bg-red-100 text-red-800",
  "60": "bg-amber-100 text-amber-900",
  "90": "bg-muted text-muted-foreground",
};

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
    queryFn: async (): Promise<{ docs: PanelDocument[]; renewalReady: boolean }> => {
      const load = (cols: string) =>
        table().select(cols).eq("profile_id", userId).order("created_at", { ascending: false });
      const full = await load(`${BASE_COLUMNS}, ${RENEWAL_COLUMNS}`);
      if (!full.error) return { docs: (full.data ?? []) as PanelDocument[], renewalReady: true };
      // Antes do SQL do SUP-355 as colunas da renovação não existem: mostra o resto na mesma.
      if (!/renewal_requested_at|submitted_/.test(full.error.message))
        throw new Error(full.error.message);
      const base = await load(BASE_COLUMNS);
      if (base.error) throw new Error(base.error.message);
      return { docs: (base.data ?? []) as PanelDocument[], renewalReady: false };
    },
  });

  const [adding, setAdding] = useState<"limosa" | "other" | null>(null);
  const [form, setForm] = useState<NewDocumentInput>({ doc_type: "limosa" });
  const [cancelling, setCancelling] = useState<EmployeeDocument | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [requesting, setRequesting] = useState<PanelDocument | null>(null);
  const [requestNote, setRequestNote] = useState("");
  const [notifyEmployee, setNotifyEmployee] = useState(true);
  const [renewing, setRenewing] = useState<PanelDocument | null>(null);
  const [renewForm, setRenewForm] = useState<RenewInput>({});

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

  const requestMut = useMutation({
    mutationFn: async ({
      doc,
      note,
      notify,
    }: {
      doc: PanelDocument;
      note: string;
      notify: boolean;
    }) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { error } = await (supabase.rpc as any)("employee_document_request_renewal", {
        _document_id: doc.id,
        _note: note.trim() || null,
        _notify_employee: notify,
      });
      if (error) throw new Error(renewalErrorMessage(error.message));
      return notify;
    },
    onSuccess: (notified) => {
      toast.success(
        notified ? "Renovação pedida. O colaborador foi avisado." : "Renovação pedida registada.",
      );
      setRequesting(null);
      refresh();
    },
    onError: (e) => toast.error((e as Error).message),
  });

  const renewMut = useMutation({
    mutationFn: async ({ doc, input }: { doc: PanelDocument; input: RenewInput }) => {
      const errors = validateRenewal(doc, input);
      if (errors.length > 0) throw new Error(errors.join(" "));
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { error } = await (supabase.rpc as any)("employee_document_renew", {
        _document_id: doc.id,
        _number: input.number?.trim() || null,
        _valid_from: input.valid_from || null,
        _valid_until: input.valid_until,
        _notes: input.notes?.trim() || null,
      });
      if (error) throw new Error(renewalErrorMessage(error.message));
    },
    onSuccess: () => {
      toast.success("Renovação registada. O anterior fica no histórico como substituído.");
      setRenewing(null);
      refresh();
    },
    onError: (e) => toast.error((e as Error).message),
  });

  const openSubmitted = async (doc: PanelDocument) => {
    if (!doc.submitted_attachment_id) return;
    const { data, error } = await supabase
      .from("employee_attachments")
      .select("storage_path")
      .eq("id", doc.submitted_attachment_id)
      .maybeSingle();
    const path = (data as { storage_path?: string } | null)?.storage_path;
    if (error || !path) {
      toast.error("Não foi possível abrir o ficheiro. Veja nos Anexos.");
      return;
    }
    const signed = await supabase.storage.from("employee-docs").createSignedUrl(path, 120);
    if (signed.error || !signed.data?.signedUrl) {
      toast.error("Não foi possível abrir o ficheiro. Veja nos Anexos.");
      return;
    }
    window.open(signed.data.signedUrl, "_blank", "noopener");
  };

  if (docsQ.isLoading)
    return <p className="text-sm text-muted-foreground">A carregar documentos…</p>;
  if (docsQ.isError) {
    const msg = (docsQ.error as Error).message;
    // Antes de o SQL do SUP-352 ser aplicado, a tabela não existe: avisa sem assustar.
    if (/employee_documents/.test(msg) && /exist|schema cache|not find/i.test(msg))
      return (
        <p className="text-sm text-muted-foreground" data-testid="employee-documents-not-ready">
          Histórico de documentos e Limosa ainda não estão ativos neste sistema.
        </p>
      );
    return (
      <p className="text-sm text-destructive">
        Não foi possível carregar o histórico de documentos ({msg}).
      </p>
    );
  }

  const renewalReady = docsQ.data?.renewalReady ?? false;
  const groups = groupDocuments(docsQ.data?.docs ?? []) as {
    key: string;
    title: string;
    docs: PanelDocument[];
  }[];
  const startAdd = (t: "limosa" | "other") => {
    setForm({ doc_type: t });
    setAdding(t);
  };

  return (
    <section
      className="space-y-4 rounded-xl border border-border p-4"
      data-testid="employee-documents-panel"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold">Limosa, outros documentos e histórico</h3>
          <p className="text-xs text-muted-foreground">
            Ao trocar o número de um documento acima (ex.: TR novo), o anterior fica aqui como
            substituído.
          </p>
        </div>
        {canEdit && (
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => startAdd("limosa")}
              data-testid="doc-add-limosa"
            >
              <Plus className="mr-1 h-4 w-4" /> Limosa
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => startAdd("other")}
              data-testid="doc-add-other"
            >
              <Plus className="mr-1 h-4 w-4" /> Outro documento
            </Button>
          </div>
        )}
      </div>

      {adding && (
        <div
          className="grid gap-3 rounded-lg border border-dashed border-primary/50 p-3 sm:grid-cols-2"
          data-testid="doc-add-form"
        >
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
            <Input
              value={form.number ?? ""}
              onChange={(e) => setForm((f) => ({ ...f, number: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Observação</Label>
            <Input
              value={form.notes ?? ""}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
            />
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
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setAdding(null)}
              disabled={addMut.isPending}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => addMut.mutate(form)}
              disabled={addMut.isPending}
              data-testid="doc-add-save"
            >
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
              const left = d.status === "ativo" ? daysUntil(d.valid_until) : null;
              const level = expiryLevel(left);
              const renewal = renewalReady ? renewalState(d) : null;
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
                    {renewal === "pedido" && (
                      <span
                        className="block text-xs text-amber-800"
                        data-testid="doc-renewal-requested"
                      >
                        Renovação pedida em {fmt(d.renewal_requested_at ?? null)}
                        {d.renewal_note ? ` · ${d.renewal_note}` : ""}
                      </span>
                    )}
                    {renewal === "enviado" && (
                      <span
                        className="block text-xs text-emerald-700"
                        data-testid="doc-renewal-submitted"
                      >
                        Documento enviado pelo colaborador em{" "}
                        {fmt((d.submitted_at ?? "").slice(0, 10) || null)}
                        {d.submitted_note ? ` · ${d.submitted_note}` : ""}
                        {!renewsInPanel(d.doc_type) && " — atualize o número/validade acima"}
                      </span>
                    )}
                  </span>
                  {level !== null && level !== "caducado" && (
                    <Badge
                      variant="secondary"
                      className={EXPIRY_BADGE[String(level)]}
                      data-testid="doc-expiry-badge"
                    >
                      {expiryText(left)}
                    </Badge>
                  )}
                  <Badge variant="secondary" className={st.className}>
                    {st.label}
                  </Badge>
                  {renewal === "enviado" && d.submitted_attachment_id && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 text-xs"
                      onClick={() => void openSubmitted(d)}
                      data-testid="doc-open-submitted"
                    >
                      <FileText className="mr-1 h-3.5 w-3.5" /> Ver enviado
                    </Button>
                  )}
                  {canEdit &&
                    renewalReady &&
                    d.status === "ativo" &&
                    d.valid_until &&
                    renewal !== "enviado" && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-7 text-xs"
                        onClick={() => {
                          setRequesting(d);
                          setRequestNote("");
                          setNotifyEmployee(true);
                          setRenewing(null);
                        }}
                        data-testid="doc-request-renewal"
                      >
                        <Send className="mr-1 h-3.5 w-3.5" />{" "}
                        {renewal === "pedido" ? "Pedir de novo" : "Pedir renovação"}
                      </Button>
                    )}
                  {canEdit && renewalReady && d.status === "ativo" && renewsInPanel(d.doc_type) && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 text-xs"
                      onClick={() => {
                        setRenewing(d);
                        setRenewForm({ number: d.number ?? "" });
                        setRequesting(null);
                      }}
                      data-testid="doc-renew"
                    >
                      <RefreshCw className="mr-1 h-3.5 w-3.5" /> Registar renovação
                    </Button>
                  )}
                  {canEdit &&
                    d.status === "ativo" &&
                    (d.doc_type === "limosa" || d.doc_type === "other") && (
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

      {requesting && (
        <div
          className="space-y-2 rounded-lg border border-primary/40 bg-primary/5 p-3"
          data-testid="doc-request-form"
        >
          <p className="text-sm font-medium">
            Pedir a renovação de {documentLabel(requesting)}
            {requesting.valid_until ? ` (válido até ${fmt(requesting.valid_until)})` : ""}?
          </p>
          <Input
            value={requestNote}
            maxLength={500}
            placeholder="Nota para o colaborador (opcional)"
            onChange={(e) => setRequestNote(e.target.value)}
          />
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={notifyEmployee}
              onChange={(e) => setNotifyEmployee(e.target.checked)}
              data-testid="doc-request-notify"
            />
            Avisar o colaborador (pode enviar o documento renovado no Perfil)
          </label>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setRequesting(null)}
              disabled={requestMut.isPending}
            >
              Voltar
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={requestMut.isPending}
              onClick={() =>
                requestMut.mutate({ doc: requesting, note: requestNote, notify: notifyEmployee })
              }
              data-testid="doc-request-save"
            >
              {requestMut.isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
              Registar pedido
            </Button>
          </div>
        </div>
      )}

      {renewing && (
        <div
          className="grid gap-3 rounded-lg border border-dashed border-primary/50 p-3 sm:grid-cols-2"
          data-testid="doc-renew-form"
        >
          <p className="text-sm font-medium sm:col-span-2">
            Renovar {documentLabel(renewing)} (atual até {fmt(renewing.valid_until)}). O atual fica
            no histórico como substituído.
          </p>
          <div className="space-y-1.5">
            <Label>
              {renewing.doc_type === "limosa" ? "Nº da nova declaração Limosa" : "Número"}
            </Label>
            <Input
              value={renewForm.number ?? ""}
              onChange={(e) => setRenewForm((f) => ({ ...f, number: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Observação</Label>
            <Input
              value={renewForm.notes ?? ""}
              onChange={(e) => setRenewForm((f) => ({ ...f, notes: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label>{renewing.doc_type === "limosa" ? "Data de início *" : "Válido desde"}</Label>
            <Input
              type="date"
              value={renewForm.valid_from ?? ""}
              onChange={(e) => setRenewForm((f) => ({ ...f, valid_from: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Nova data de fim *</Label>
            <Input
              type="date"
              value={renewForm.valid_until ?? ""}
              onChange={(e) => setRenewForm((f) => ({ ...f, valid_until: e.target.value }))}
            />
          </div>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setRenewing(null)}
              disabled={renewMut.isPending}
            >
              Voltar
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={renewMut.isPending}
              onClick={() => renewMut.mutate({ doc: renewing, input: renewForm })}
              data-testid="doc-renew-save"
            >
              {renewMut.isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
              Registar renovação
            </Button>
          </div>
        </div>
      )}

      {cancelling && (
        <div
          className="space-y-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3"
          data-testid="doc-cancel-form"
        >
          <p className="text-sm font-medium">
            Cancelar {documentLabel(cancelling)}
            {cancelling.number ? ` · ${cancelling.number}` : ""}? Continua no histórico como
            cancelado.
          </p>
          <Input
            value={cancelReason}
            placeholder="Motivo (obrigatório)"
            onChange={(e) => setCancelReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setCancelling(null)}
              disabled={cancelMut.isPending}
            >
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
