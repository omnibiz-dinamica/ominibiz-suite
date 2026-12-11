/**
 * OmniBiz · Visualizador de Folha de Ponto (ADR-038).
 * Usado pelo Gestor (Fechamento) e pelo Contabilista.
 * Folha e Conferência Previsto x Real numa só tabela, com todos os dias do mês
 * (10/11/2026). O PDF continua igual (TimesheetDaysTable / timesheet-pdf).
 */
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { correctionRequestText } from "@/lib/ponto/correction-request";
import { TimesheetCorrectionEditor } from "@/components/ponto/TimesheetCorrectionEditor";
import { Dialog, DialogContent, ModalBody, ModalFooter, ModalHeader } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Download, FileText, Loader2, Lock, Pencil, Printer } from "lucide-react";
import {
  TIMESHEET_STATUS_LABEL,
  buildSnapshot,
  formatMinutes,
  getVersion,
  logAccess,
  monthLabel,
  timesheetPayLabel,
  type TimesheetListRow,
} from "@/lib/timesheet";
import { timesheetRowToPdf } from "@/lib/timesheet-batch";
import { downloadBytes, printBytes } from "@/lib/timesheet-pdf";
import { resolveVersionSignature, signatureNotice } from "@/lib/timesheet-signature";
import { withLiveExtras } from "@/lib/timesheet-view";
import { TimesheetClosingTable } from "@/components/ponto/TimesheetClosingTable";
import { isClosingLocked } from "@/lib/ponto/closing-table";
import { closingNextStep } from "@/lib/ponto/closing-steps";
import { toast } from "sonner";
import { dayTypeRows, holidayLabels, missingEmployeeRate } from "@/lib/ponto/day-type-summary";

export function TimesheetViewerDialog({
  row,
  companyId,
  year,
  month,
  onClose,
  canEdit = false,
  onChanged,
  onCloseSheet,
}: {
  row: TimesheetListRow | null;
  companyId: string;
  year: number;
  month: number;
  onClose: () => void;
  /** Gestor no Fechamento: pode corrigir horas/datas/cliente no próprio modal. */
  canEdit?: boolean;
  /** Depois de gravar uma correção (ex.: atualizar a lista). */
  onChanged?: () => void;
  /**
   * SUP-300 (19/11/2026): fechar a folha sem sair do "Ver" (corrigir e fechar
   * no mesmo sítio). Só aparece quando o passo do fecho o permite; o banco
   * continua a validar (timesheet_manager_close só depois de assinado).
   */
  onCloseSheet?: (row: TimesheetListRow) => Promise<boolean>;
}) {
  const [editing, setEditing] = useState(false);
  const [closing, setClosing] = useState(false);
  // Depois de uma correção numa folha assinada há uma versão nova: mostra essa.
  const [versionOverride, setVersionOverride] = useState<{
    period: string;
    version: number;
  } | null>(null);
  const currentVersion =
    row && versionOverride?.period === row.period_id
      ? versionOverride.version
      : (row?.current_version ?? 0);
  const viewRow = row ? { ...row, current_version: currentVersion } : null;

  const snap = useQuery({
    queryKey: ["timesheet-view", row?.period_id, currentVersion],
    enabled: !!row,
    queryFn: async () => {
      void logAccess(row!.period_id, "REPORT_VIEWED");
      if (currentVersion > 0) {
        const v = await getVersion(row!.period_id, currentVersion);
        if (v?.snapshot) {
          const sig = resolveVersionSignature(v, v.snapshot, {
            signedAt: v.signed_at ?? row!.signed_at,
          });
          const view = await withLiveExtras(v.snapshot);
          return {
            snapshot: view.snapshot,
            extrasLive: view.extrasLive,
            signatureUrl: sig.signatureUrl,
          };
        }
      }
      const snapshot = await buildSnapshot({
        companyId,
        employeeId: row!.employee_id,
        year,
        month,
      });
      return { snapshot, extrasLive: false, signatureUrl: null as string | null };
    },
  });

  // 11/12/2026 (Marco, V-clean): o gestor não via o que o funcionário pediu
  // para corrigir. O texto está em timesheet_periods.correction_reason.
  const correction = useQuery({
    queryKey: ["timesheet-correction-request", row?.period_id],
    enabled: !!row && row.status === "aguardando_correcao",
    queryFn: async () => {
      const { data, error } = await supabase
        .from("timesheet_periods")
        .select("correction_reason, correction_requested_at")
        .eq("id", row!.period_id)
        .maybeSingle();
      if (error) throw error;
      return data as { correction_reason: string | null; correction_requested_at: string | null } | null;
    },
  });
  const correctionText =
    row?.status === "aguardando_correcao"
      ? correctionRequestText(correction.data?.correction_reason, correction.data?.correction_requested_at)
      : null;

  const exportPdf = async (mode: "print" | "download") => {
    if (!row) return;
    try {
      const bytes = await timesheetRowToPdf(viewRow ?? row, { companyId, year, month });
      void logAccess(row.period_id, "REPORT_DOWNLOADED");
      if (mode === "print") printBytes(bytes);
      else
        downloadBytes(
          bytes,
          `folha-ponto-${(row.employee_name ?? "funcionario").replace(/\s+/g, "-").toLowerCase()}-${year}-${String(month).padStart(2, "0")}.pdf`,
        );
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <Dialog
      open={!!row}
      onOpenChange={(v) => {
        if (!v) {
          setEditing(false);
          onClose();
        }
      }}
    >
      <DialogContent size="xl">
        <ModalHeader
          icon={FileText}
          title={row ? `${row.employee_name ?? "Funcionário"} · ${monthLabel(month, year)}` : ""}
          description={row ? TIMESHEET_STATUS_LABEL[row.status] : ""}
        />
        <ModalBody>
          {snap.isLoading ? (
            <div className="text-sm text-muted-foreground">Carregando...</div>
          ) : snap.data ? (
            <div className="space-y-4">
              {correctionText && (
                <div
                  role="alert"
                  data-testid="correction-request"
                  className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm"
                >
                  <div className="font-medium text-destructive">{correctionText.title}</div>
                  <div className="mt-1 whitespace-pre-wrap">{correctionText.reason}</div>
                  <div className="mt-1 text-xs text-muted-foreground">{correctionText.hint}</div>
                </div>
              )}
              {(() => {
                const notice = signatureNotice({
                  signedAt: row?.signed_at,
                  snapshotSignatureUrl: snap.data.signatureUrl,
                });
                return notice ? (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                    {notice}
                  </div>
                ) : null;
              })()}
              {canEdit &&
                row &&
                (editing ? (
                  <TimesheetCorrectionEditor
                    periodId={row.period_id}
                    companyId={companyId}
                    employeeId={row.employee_id}
                    year={year}
                    month={month}
                    onCancel={() => setEditing(false)}
                    onSaved={(version) => {
                      if (version > 0) setVersionOverride({ period: row.period_id, version });
                      void snap.refetch();
                      onChanged?.();
                    }}
                  />
                ) : (
                  <div className="flex justify-end">
                    <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
                      <Pencil className="h-4 w-4" /> Corrigir pontos
                    </Button>
                  </div>
                ))}
              {row && (
                <TimesheetClosingTable
                  companyId={companyId}
                  employeeId={row.employee_id}
                  employeeName={row.employee_name}
                  year={year}
                  month={month}
                  snapshot={snap.data.snapshot}
                  canEdit={canEdit}
                  locked={isClosingLocked(viewRow ?? row)}
                  onChanged={() => {
                    void snap.refetch();
                    onChanged?.();
                  }}
                />
              )}
              <div className="grid gap-2 rounded-xl border border-border bg-card/60 p-4 text-sm sm:grid-cols-4">
                <div>
                  <div className="text-xs uppercase text-muted-foreground">Horas</div>
                  <div className="font-medium">
                    {formatMinutes(snap.data.snapshot.summary.worked_minutes)}
                  </div>
                </div>
                <div>
                  <div className="text-xs uppercase text-muted-foreground">Dias</div>
                  <div className="font-medium">{snap.data.snapshot.summary.paid_days}</div>
                </div>
                <div>
                  <div className="text-xs uppercase text-muted-foreground">Tipo</div>
                  <div className="font-medium">
                    {timesheetPayLabel(snap.data.snapshot.summary.payment_type_used)}
                  </div>
                </div>
                <div>
                  <div className="text-xs uppercase text-muted-foreground">Total</div>
                  <div className="font-medium">
                    {snap.data.snapshot.summary.payment_type_used === "monthly"
                      ? (snap.data.snapshot.summary.monthly_amount ?? "—")
                      : (snap.data.snapshot.summary.calculated_amount ?? "—")}{" "}
                    {snap.data.snapshot.summary.currency}
                  </div>
                </div>
              </div>
              {(() => {
                // 14/11/2026: somatório de horas da semana e do fim de semana/feriado.
                const summary = snap.data.snapshot.summary;
                const rows = dayTypeRows(summary.by_day_type);
                const holidays = holidayLabels(summary.by_day_type);
                const missing = missingEmployeeRate(summary.by_client);
                if (!rows && !missing) return null;
                return (
                  <div className="space-y-2">
                    {missing && (
                      <div
                        role="alert"
                        className="rounded-xl border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive"
                      >
                        Falta o valor no cadastro do funcionário: há horas a 0,00. Preencha em Equipe →
                        Financeiro (valor hora da semana e do fim de semana/feriado).
                      </div>
                    )}
                    {rows && (
                      <div className="grid gap-2 rounded-xl border border-border bg-card/60 p-4 text-sm sm:grid-cols-2">
                        {rows.map((r) => (
                          <div key={r.key}>
                            <div className="text-xs uppercase text-muted-foreground">Horas · {r.label}</div>
                            <div className="font-medium">
                              {formatMinutes(r.minutes)}{" "}
                              <span className="text-xs font-normal text-muted-foreground">
                                · {r.days} dia(s) · {r.amount.toFixed(2)} {summary.currency}
                              </span>
                            </div>
                            {r.key === "weekend" && holidays.length > 0 && (
                              <div className="text-xs text-muted-foreground">
                                Feriados: {holidays.join(", ")}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}
              {(snap.data.snapshot.summary.by_client?.length ?? 0) > 0 && (
                <div className="rounded-xl border border-border bg-card/60 p-4 text-sm">
                  <div className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
                    Composição por cliente
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[32rem]">
                      <thead className="text-xs text-muted-foreground">
                        <tr>
                          <th className="py-1 text-left font-medium">Cliente</th>
                          <th className="py-1 text-left font-medium">Forma</th>
                          <th className="py-1 text-right font-medium">Valor</th>
                          <th className="py-1 text-right font-medium">Horas</th>
                          <th className="py-1 text-right font-medium">Dias</th>
                          <th className="py-1 text-right font-medium">Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {snap.data.snapshot.summary.by_client!.map((c) => (
                          <tr
                            key={`${c.client_id ?? "sem"}:${c.pay_model}`}
                            className="border-t border-border"
                          >
                            <td className="py-1">{c.client_name}</td>
                            <td className="py-1">{timesheetPayLabel(c.pay_model)}</td>
                            <td className="py-1 text-right">
                              {c.unit_rate != null ? Number(c.unit_rate).toFixed(2) : "—"}
                            </td>
                            <td className="py-1 text-right">{formatMinutes(c.minutes)}</td>
                            <td className="py-1 text-right">{c.days}</td>
                            <td className="py-1 text-right font-medium">
                              {Number(c.amount).toFixed(2)} {snap.data.snapshot.summary.currency}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="text-sm text-destructive">Não foi possível carregar o relatório.</div>
          )}
        </ModalBody>
        <ModalFooter>
          {onCloseSheet && row && (
            <Button
              variant="default"
              data-testid="viewer-close-sheet"
              disabled={closing || editing || !closingNextStep(row.status).canClose}
              title={
                closingNextStep(row.status).canClose
                  ? "Fechar a folha assinada"
                  : `Ainda não pode fechar · ${closingNextStep(row.status).next}`
              }
              onClick={async () => {
                setClosing(true);
                try {
                  if (await onCloseSheet(viewRow ?? row)) onClose();
                } finally {
                  setClosing(false);
                }
              }}
            >
              {closing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Lock className="h-4 w-4" />
              )}{" "}
              Fechar folha
            </Button>
          )}
          <Button variant="ghost" onClick={() => exportPdf("print")}>
            <Printer className="h-4 w-4" /> Imprimir
          </Button>
          <Button variant="outline" onClick={() => exportPdf("download")}>
            <Download className="h-4 w-4" /> Baixar PDF
          </Button>
        </ModalFooter>
      </DialogContent>
    </Dialog>
  );
}
