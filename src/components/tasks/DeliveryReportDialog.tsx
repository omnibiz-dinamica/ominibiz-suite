/**
 * Relatório de entrega da tarefa (15/12/2026) — janela no estilo do OmniBiz,
 * inspirada no formulário "Oplevering dampkappen": fotos antes e depois,
 * perguntas Sim / Não, observações, nome e assinatura do supervisor.
 * Ecrã inteiro no telemóvel (ModalShell do sistema). O funcionário preenche e
 * envia; a gestão consulta, abre o PDF e pode reabrir.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import SignaturePad from "signature_pad";
import {
  Camera,
  ClipboardCheck,
  Eraser,
  FileDown,
  Image as ImageIcon,
  Loader2,
  RotateCcw,
  Save,
  Send,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, ModalBody, ModalFooter, ModalHeader, ModalSection } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { tr } from "@/i18n";
import {
  DELIVERY_NAME_MAX,
  DELIVERY_NOTES_MAX,
  DELIVERY_QUESTIONS,
  deliveryMissing,
  deliveryMissingFields,
  type DeliveryAnswers,
  type DeliveryReport,
} from "@/lib/tasks/delivery-report";
import {
  addDeliveryPhotos,
  ensureDeliveryDraft,
  fetchDeliveryReport,
  openDeliveryPdf,
  removeDeliveryPhoto,
  reopenDeliveryReport,
  saveDeliveryDraft,
  saveDeliverySignatureDraft,
  signedUrls,
  submitDeliveryReport,
} from "@/lib/tasks/delivery-report-api";

export const deliveryReportKey = (taskId: string | null | undefined) => ["task-delivery-report", taskId] as const;

function Required() {
  return (
    <span className="shrink-0 rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
      {tr("Obrigatório")}
    </span>
  );
}

function PhotoField({
  title,
  paths,
  urls,
  editable,
  busy,
  onAdd,
  onRemove,
  testId,
  required,
}: {
  required: boolean;
  title: string;
  paths: string[];
  urls: Record<string, string>;
  editable: boolean;
  busy: boolean;
  onAdd: (files: File[]) => void;
  onRemove: (path: string) => void;
  testId: string;
}) {
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const pick = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length) onAdd(files);
  };
  return (
    <div className="space-y-2" data-testid={testId}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium">{title}</span>
          {editable && required && <Required />}
          {paths.length > 0 && <span className="text-xs text-muted-foreground">({paths.length})</span>}
        </div>
        {editable && (
          <div className="flex items-center gap-1">
            <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={pick} />
            <input ref={galleryRef} type="file" accept="image/*" multiple className="hidden" onChange={pick} />
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-10 w-10"
              disabled={busy}
              onClick={() => galleryRef.current?.click()}
              aria-label={tr("Escolher da galeria")}
              title={tr("Escolher da galeria")}
            >
              <ImageIcon className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-10 w-10"
              disabled={busy}
              onClick={() => cameraRef.current?.click()}
              aria-label={tr("Tirar foto")}
              title={tr("Tirar foto")}
            >
              <Camera className="h-4 w-4" />
            </Button>
          </div>
        )}
      </div>
      {paths.length === 0 ? (
        <div className="grid h-24 place-items-center rounded-lg border border-dashed border-border text-xs text-muted-foreground">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : tr("Sem fotos")}
        </div>
      ) : (
        // 16/12/2026: área com altura máxima e rolagem própria — muitas fotos
        // não fazem a janela crescer.
        <div
          className="grid max-h-56 grid-cols-3 gap-2 overflow-y-auto overscroll-contain rounded-lg pr-1 sm:max-h-64 sm:grid-cols-4"
          data-testid={`${testId}-grid`}
        >
          {paths.map((p) => (
            <div key={p} className="relative aspect-[4/3] overflow-hidden rounded-lg border border-border bg-muted">
              {urls[p] ? (
                <a href={urls[p]} target="_blank" rel="noopener noreferrer">
                  <img src={urls[p]} alt="" className="h-full w-full object-cover" loading="lazy" />
                </a>
              ) : (
                <div className="grid h-full place-items-center">
                  <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                </div>
              )}
              {editable && (
                <button
                  type="button"
                  onClick={() => onRemove(p)}
                  disabled={busy}
                  className="absolute right-1 top-1 grid h-7 w-7 place-items-center rounded-full bg-background/90 text-foreground shadow"
                  aria-label={tr("Remover foto")}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))}
          {busy && (
            <div className="grid aspect-[4/3] place-items-center rounded-lg border border-dashed border-border">
              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function YesNo({
  value,
  onChange,
  disabled,
}: {
  value: boolean | undefined;
  onChange: (v: boolean) => void;
  disabled: boolean;
}) {
  const opt = (v: boolean, label: string) => (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onChange(v)}
      aria-pressed={value === v}
      className={cn(
        "h-11 flex-1 rounded-lg border text-sm font-medium transition-colors",
        value === v
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-muted/60 text-foreground hover:bg-muted",
        disabled && "cursor-default opacity-80",
      )}
    >
      {label}
    </button>
  );
  return (
    <div className="flex gap-2">
      {opt(true, tr("Sim"))}
      {opt(false, tr("Não"))}
    </div>
  );
}

export function DeliveryReportDialog({
  open,
  onOpenChange,
  taskId,
  companyId,
  clientName,
  employeeName,
  timeZone,
  canFill,
  isManager,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  taskId: string;
  companyId: string;
  clientName: string;
  employeeName: string;
  timeZone: string;
  /** O funcionário da tarefa (preenche e envia). */
  canFill: boolean;
  /** Gestão: consulta, abre o PDF e pode reabrir. */
  isManager: boolean;
}) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: deliveryReportKey(taskId),
    enabled: open,
    queryFn: () => (canFill ? ensureDeliveryDraft(taskId, companyId) : fetchDeliveryReport(taskId)),
  });
  const report = q.data ?? null;
  const editable = !!report && canFill && report.status === "rascunho";

  const [answers, setAnswers] = useState<DeliveryAnswers>({});
  const [notes, setNotes] = useState("");
  const [supervisor, setSupervisor] = useState("");
  const [busyKind, setBusyKind] = useState<"antes" | "depois" | null>(null);
  const [hasStroke, setHasStroke] = useState(false);
  const loadedFor = useRef<string | null>(null);

  // ---- Gravação automática (16/12/2026): o que se escreve fica guardado
  // mesmo sem carregar em "Guardar rascunho" — ao fim de um segundo sem
  // escrever e sempre que a janela fecha.
  const latest = useRef({ report, answers, notes, supervisor, editable });
  latest.current = { report, answers, notes, supervisor, editable };
  const fieldsDirty = useRef(false);
  const sigDirty = useRef(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saving = useRef<Promise<void> | null>(null);
  const flushRef = useRef<() => Promise<void>>(async () => undefined);

  useEffect(() => {
    if (report && loadedFor.current !== `${report.id}:${report.status}`) {
      loadedFor.current = `${report.id}:${report.status}`;
      setAnswers(report.answers ?? {});
      setNotes(report.notes ?? "");
      setSupervisor(report.supervisor_name ?? "");
      fieldsDirty.current = false;
    }
  }, [report]);
  useEffect(() => {
    if (!open) loadedFor.current = null;
  }, [open]);

  const allPaths = useMemo(
    () =>
      report
        ? [...report.before_paths, ...report.after_paths, ...(report.signature_path ? [report.signature_path] : [])]
        : [],
    [report],
  );
  const urlsQ = useQuery({
    queryKey: ["task-delivery-urls", allPaths.join("|")],
    enabled: open && allPaths.length > 0,
    queryFn: () => signedUrls(allPaths),
    staleTime: 20 * 60 * 1000,
  });
  const urls = urlsQ.data ?? {};

  // ---- Assinatura
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const padRef = useRef<SignaturePad | null>(null);
  /** Imagem da assinatura já guardada (repõe-se no quadro ao reabrir). */
  const savedSigImage = useRef<string | null>(null);
  /** Último desenho (PNG) a gravar — não depende do quadro ainda existir. */
  const sigData = useRef<string | null>(null);
  const sigRestored = useRef(false);
  const signaturePath = report?.signature_path ?? null;
  useEffect(() => {
    if (!open || !editable) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ratio = Math.max(window.devicePixelRatio || 1, 1);
    let lastWidth = 0;
    const drawSaved = async (pad: SignaturePad) => {
      const img = savedSigImage.current;
      if (!img) return;
      const rect = canvas.getBoundingClientRect();
      await pad.fromDataURL(img, { ratio: 1, width: rect.width, height: rect.height });
    };
    // No telemóvel o "resize" dispara ao fazer scroll (barra do navegador):
    // só se refaz o quadro se a largura mudar, e sem perder o desenho.
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (Math.round(rect.width) === lastWidth) return;
      lastWidth = Math.round(rect.width);
      const pad = padRef.current;
      const strokes = pad?.toData() ?? [];
      canvas.width = rect.width * ratio;
      canvas.height = rect.height * ratio;
      canvas.getContext("2d")?.scale(ratio, ratio);
      if (!pad) return;
      pad.clear();
      void drawSaved(pad).then(() => {
        if (strokes.length) pad.fromData(strokes, { clear: false });
        setHasStroke(!!savedSigImage.current || strokes.length > 0);
      });
    };
    const pad = new SignaturePad(canvas, { penColor: "#111827", backgroundColor: "rgba(255,255,255,0)" });
    pad.addEventListener("endStroke", () => {
      sigRestored.current = true;
      setHasStroke(!pad.isEmpty());
      sigData.current = pad.isEmpty() ? null : pad.toDataURL("image/png");
      sigDirty.current = true;
      scheduleSave();
    });
    padRef.current = pad;
    resize();
    window.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("resize", resize);
      pad.off();
      padRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editable]);

  // Repor no quadro a assinatura guardada no rascunho.
  useEffect(() => {
    if (!open) sigRestored.current = false;
  }, [open]);
  useEffect(() => {
    if (!open || !editable || !signaturePath) return;
    // Só uma vez por abertura, e nunca por cima de um desenho novo.
    if (sigDirty.current || sigRestored.current) return;
    const url = urls[signaturePath];
    if (!url) return;
    let cancelled = false;
    (async () => {
      try {
        const blob = await (await fetch(url)).blob();
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const fr = new FileReader();
          fr.onload = () => resolve(String(fr.result));
          fr.onerror = () => reject(fr.error);
          fr.readAsDataURL(blob);
        });
        if (cancelled || sigDirty.current || sigRestored.current) return;
        sigRestored.current = true;
        savedSigImage.current = dataUrl;
        const pad = padRef.current;
        const canvas = canvasRef.current;
        if (!pad || !canvas) return;
        const rect = canvas.getBoundingClientRect();
        pad.clear();
        await pad.fromDataURL(dataUrl, { ratio: 1, width: rect.width, height: rect.height });
        setHasStroke(true);
      } catch {
        // sem assinatura reposta: o supervisor pode assinar de novo
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, editable, signaturePath, urls]);

  const flush = async () => {
    if (saveTimer.current) {
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
    if (saving.current) await saving.current;
    const cur = latest.current;
    if (!cur.editable || !cur.report) return;
    if (!fieldsDirty.current && !sigDirty.current) return;
    const run = (async () => {
      let r = cur.report!;
      try {
        if (fieldsDirty.current) {
          fieldsDirty.current = false;
          r = await saveDeliveryDraft(r, { answers: cur.answers, notes: cur.notes, supervisorName: cur.supervisor });
        }
        if (sigDirty.current) {
          sigDirty.current = false;
          const png = sigData.current;
          const blob = png ? await (await fetch(png)).blob() : null;
          r = await saveDeliverySignatureDraft(r, blob);
          if (!blob) savedSigImage.current = null;
        }
        qc.setQueryData(deliveryReportKey(taskId), r);
      } catch (e) {
        toast.error(`${tr("Não foi possível guardar o rascunho.")} ${(e as Error).message}`);
      }
    })();
    saving.current = run;
    await run;
    saving.current = null;
  };
  flushRef.current = flush;

  function scheduleSave() {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => void flushRef.current(), 1000);
  }

  // Grava ao fechar a janela (ou sair da página).
  useEffect(() => {
    if (!open) return;
    return () => void flushRef.current();
  }, [open]);

  const setReport = (r: DeliveryReport) => qc.setQueryData(deliveryReportKey(taskId), r);

  const addPhotos = async (kind: "antes" | "depois", files: File[]) => {
    if (!report) return;
    setBusyKind(kind);
    try {
      setReport(await addDeliveryPhotos(report, kind, files));
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusyKind(null);
    }
  };
  const removePhoto = async (kind: "antes" | "depois", path: string) => {
    if (!report) return;
    setBusyKind(kind);
    try {
      setReport(await removeDeliveryPhoto(report, kind, path));
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusyKind(null);
    }
  };

  const draft = useMutation({
    mutationFn: async () => {
      fieldsDirty.current = true;
      if (padRef.current && !padRef.current.isEmpty() && !signaturePath) {
        sigData.current = padRef.current.toDataURL("image/png");
        sigDirty.current = true;
      }
      await flush();
    },
    onSuccess: () => toast.success(tr("Rascunho guardado.")),
    onError: (e: Error) => toast.error(e.message),
  });

  const missing = report
    ? deliveryMissing({
        before: report.before_paths,
        after: report.after_paths,
        answers,
        supervisorName: supervisor,
        hasSignature: hasStroke,
      })
    : [];

  const missingFields = deliveryMissingFields({
    before: report?.before_paths ?? [],
    after: report?.after_paths ?? [],
    answers,
    supervisorName: supervisor,
    hasSignature: hasStroke,
  });

  const submit = useMutation({
    mutationFn: async () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      if (saving.current) await saving.current;
      const pad = padRef.current;
      if (!pad || pad.isEmpty()) throw new Error(tr("Falta a assinatura do supervisor"));
      const signature = await (await fetch(pad.toDataURL("image/png"))).blob();
      return submitDeliveryReport({
        report: report!,
        answers,
        notes,
        supervisorName: supervisor,
        signature,
        clientName,
        employeeName,
        timeZone,
      });
    },
    onSuccess: ({ report: r, emailed }) => {
      setReport(r);
      qc.invalidateQueries({ queryKey: ["task-delivery-status"] });
      toast.success(
        emailed
          ? tr("Relatório enviado. O PDF foi para o seu e-mail.")
          : tr("Relatório enviado. Não foi possível enviar o e-mail; abra o PDF aqui."),
      );
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const reopen = useMutation({
    mutationFn: () => reopenDeliveryReport(report!),
    onSuccess: (r) => {
      setReport(r);
      qc.invalidateQueries({ queryKey: ["task-delivery-status"] });
      toast.success(tr("Relatório reaberto para o funcionário corrigir."));
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const busy = draft.isPending || submit.isPending || reopen.isPending || busyKind !== null;
  const sent = report?.status === "enviado";

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (submit.isPending) return;
        if (!o) void flush();
        onOpenChange(o);
      }}
    >
      <DialogContent size="lg">
        <ModalHeader
          icon={ClipboardCheck}
          title={tr("Relatório de entrega")}
          description={
            <span className="flex flex-wrap items-center gap-2">
              <span className="truncate">{clientName}</span>
              {report && (
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[11px] font-medium",
                    sent ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300" : "bg-muted text-muted-foreground",
                  )}
                >
                  {sent ? tr("Enviado") : tr("Rascunho")}
                  {report.report_number ? ` · N.º ${report.report_number}` : ""}
                </span>
              )}
            </span>
          }
        />
        <ModalBody className="space-y-4">
          {q.isLoading ? (
            <div className="grid h-40 place-items-center">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : q.isError ? (
            <p className="text-sm text-destructive">{tr("Não foi possível abrir o relatório.")} {(q.error as Error).message}</p>
          ) : !report ? (
            <p className="text-sm text-muted-foreground">{tr("O funcionário ainda não começou o relatório desta tarefa.")}</p>
          ) : (
            <>
              <ModalSection title={tr("Trabalhos realizados")}>
                <PhotoField
                  title={tr("Fotos antes")}
                  paths={report.before_paths}
                  urls={urls}
                  editable={editable}
                  busy={busyKind === "antes"}
                  onAdd={(f) => addPhotos("antes", f)}
                  onRemove={(p) => removePhoto("antes", p)}
                  testId="delivery-before"
                  required={missingFields.before}
                />
                <PhotoField
                  title={tr("Fotos depois")}
                  paths={report.after_paths}
                  urls={urls}
                  editable={editable}
                  busy={busyKind === "depois"}
                  onAdd={(f) => addPhotos("depois", f)}
                  onRemove={(p) => removePhoto("depois", p)}
                  testId="delivery-after"
                  required={missingFields.after}
                />
              </ModalSection>

              <ModalSection title={tr("Faturação")}>
                {DELIVERY_QUESTIONS.map((qq) => (
                  <div key={qq.key} className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-sm">{tr(qq.label)}</span>
                      {editable && missingFields.questions[qq.key] && <Required />}
                    </div>
                    <YesNo
                      value={answers[qq.key]}
                      disabled={!editable}
                      onChange={(v) => {
                        setAnswers((a) => ({ ...a, [qq.key]: v }));
                        fieldsDirty.current = true;
                        scheduleSave();
                      }}
                    />
                  </div>
                ))}
                <div className="space-y-1.5">
                  <Label htmlFor="delivery-notes">{tr("Observações / particularidades")}</Label>
                  <Textarea
                    id="delivery-notes"
                    value={notes}
                    onChange={(e) => {
                      setNotes(e.target.value.slice(0, DELIVERY_NOTES_MAX));
                      fieldsDirty.current = true;
                      scheduleSave();
                    }}
                    rows={4}
                    disabled={!editable}
                  />
                </div>
              </ModalSection>

              <ModalSection title={tr("Assinatura")}>
                <p className="text-sm">{tr("O cliente concorda com os trabalhos realizados.")}</p>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Label htmlFor="delivery-supervisor">{tr("Nome do supervisor")}</Label>
                    {editable && missingFields.supervisor && <Required />}
                  </div>
                  <Input
                    id="delivery-supervisor"
                    value={supervisor}
                    maxLength={DELIVERY_NAME_MAX}
                    onChange={(e) => {
                      setSupervisor(e.target.value);
                      fieldsDirty.current = true;
                      scheduleSave();
                    }}
                    disabled={!editable}
                    autoComplete="off"
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium">{tr("Assinatura do supervisor")}</span>
                    {editable && missingFields.signature && <Required />}
                  </div>
                  {editable ? (
                    <div className="space-y-2">
                      <canvas
                        ref={canvasRef}
                        className="h-48 w-full touch-none rounded-lg border-2 border-foreground/70 bg-white"
                        data-testid="delivery-signature"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          padRef.current?.clear();
                          savedSigImage.current = null;
                          sigData.current = null;
                          setHasStroke(false);
                          sigDirty.current = true;
                          scheduleSave();
                        }}
                      >
                        <Eraser className="mr-1 h-4 w-4" /> {tr("Limpar")}
                      </Button>
                    </div>
                  ) : report.signature_path && urls[report.signature_path] ? (
                    <img
                      src={urls[report.signature_path]}
                      alt={tr("Assinatura do supervisor")}
                      className="h-32 rounded-lg border border-border bg-white object-contain p-2"
                    />
                  ) : (
                    <p className="text-sm text-muted-foreground">—</p>
                  )}
                </div>
              </ModalSection>

              {editable && missing.length > 0 && (
                <p className="text-xs text-muted-foreground" data-testid="delivery-missing">
                  {tr("Para enviar falta:")} {missing.map((m) => tr(m)).join(" · ")}
                </p>
              )}
              {sent && report.submitted_at && (
                <p className="text-xs text-muted-foreground">
                  {tr("Enviado em")} {new Date(report.submitted_at).toLocaleString()}
                </p>
              )}
            </>
          )}
        </ModalBody>
        <ModalFooter className="gap-2">
          {editable ? (
            <>
              <Button type="button" variant="outline" disabled={busy} onClick={() => draft.mutate()}>
                <Save className="mr-1.5 h-4 w-4" /> {tr("Guardar rascunho")}
              </Button>
              <Button
                type="button"
                disabled={busy || missing.length > 0}
                onClick={() => submit.mutate()}
                data-testid="delivery-submit"
              >
                {submit.isPending ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Send className="mr-1.5 h-4 w-4" />}
                {submit.isPending ? tr("A enviar…") : tr("Enviar relatório")}
              </Button>
            </>
          ) : (
            <>
              {isManager && sent && (
                <Button type="button" variant="outline" disabled={busy} onClick={() => reopen.mutate()}>
                  <RotateCcw className="mr-1.5 h-4 w-4" /> {tr("Reabrir")}
                </Button>
              )}
              {report?.pdf_path && sent && (
                <Button
                  type="button"
                  onClick={() => openDeliveryPdf(report, clientName).catch((e: Error) => toast.error(e.message))}
                >
                  <FileDown className="mr-1.5 h-4 w-4" /> {tr("Abrir PDF")}
                </Button>
              )}
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                {tr("Fechar")}
              </Button>
            </>
          )}
        </ModalFooter>
      </DialogContent>
    </Dialog>
  );
}
