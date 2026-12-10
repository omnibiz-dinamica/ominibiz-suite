/**
 * Passo 4 (10/12/2026) — corrigir ponto batido errado, pelo gestor:
 *  - "move":    passar o ponto para a tarefa certa do mesmo funcionário;
 *  - "void":    anular (devolver para refazer), com motivo;
 *  - "restore": desfazer uma anulação feita por engano.
 * O banco valida tudo (permissão, empresa, folha fechada, duplicados) e envia
 * uma única notificação ao funcionário; este ecrã só avisa antes.
 */
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRightLeft, RotateCcw, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, ModalBody, ModalFooter, ModalHeader, ModalSection } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatInTz } from "@/lib/company-time";
import { STATUS_LABELS, type TaskStatus } from "@/lib/tasks";
import { punchAdminMoveToTask, punchAdminRestoreVoid, punchAdminVoidForRedo } from "@/lib/punch-admin";
import {
  isPunchPeriodClosed,
  moveSearchWindow,
  moveTargetProblem,
  punchMonths,
  punchReasonError,
  sortByProximity,
  type PeriodStatusRow,
} from "@/lib/punch/correction";
import { tr } from "@/i18n";

export type PunchCorrectionMode = "move" | "void" | "restore";

export type PunchCorrectionEntry = {
  id: string;
  company_id: string;
  user_id: string;
  task_id: string | null;
  started_at: string;
  ended_at: string | null;
  effective_minutes?: number | null;
  entry_kind?: string | null;
  voided_at?: string | null;
  void_reason?: string | null;
  taskTitle?: string | null;
  employeeName?: string | null;
};

type CandidateTask = {
  id: string;
  title: string;
  status: string;
  assigned_to: string | null;
  client_id: string | null;
  scheduled_for: string | null;
  recurrence_date: string | null;
  due_at: string | null;
  deleted_at: string | null;
  hasPunch?: boolean;
  clientName?: string | null;
};

const MODE_TEXT: Record<PunchCorrectionMode, { title: string; description: string; action: string; done: string }> = {
  move: {
    title: "Mover ponto para outra tarefa",
    description:
      "O horário não muda. A tarefa antiga volta a pendente se ficar sem ponto e a nova fica concluída. O funcionário recebe uma notificação.",
    action: "Mover ponto",
    done: "Ponto movido para a tarefa certa.",
  },
  void: {
    title: "Anular ponto (devolver para refazer)",
    description:
      "O ponto deixa de contar nas horas e no pagamento e a tarefa volta a pendente. O funcionário recebe uma notificação para refazer. Pode ser desfeito em «Pontos anulados».",
    action: "Anular ponto",
    done: "Ponto anulado e devolvido para refazer.",
  },
  restore: {
    title: "Restaurar ponto anulado",
    description:
      "O ponto volta a contar com os valores de antes da anulação e a tarefa fica concluída. O funcionário recebe uma notificação.",
    action: "Restaurar ponto",
    done: "Ponto restaurado.",
  },
};

const ICON = { move: ArrowRightLeft, void: RotateCcw, restore: Undo2 } as const;

function minutesLabel(m: number | null | undefined) {
  if (m == null) return "—";
  return `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}`;
}

export function PunchCorrectionDialog({
  open,
  onOpenChange,
  mode,
  entry,
  timeZone,
  onDone,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: PunchCorrectionMode;
  entry: PunchCorrectionEntry | null;
  timeZone: string;
  onDone?: () => void;
}) {
  const qc = useQueryClient();
  const [reason, setReason] = useState("");
  const [targetId, setTargetId] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setReason("");
      setTargetId(null);
    }
  }, [open, entry?.id, mode]);

  // Folha do mês fechada? (o banco bloqueia de qualquer forma)
  const periodsQ = useQuery({
    queryKey: ["punch-correction-periods", entry?.company_id, entry?.user_id, entry?.started_at],
    enabled: open && !!entry,
    queryFn: async (): Promise<PeriodStatusRow[]> => {
      const years = Array.from(new Set(punchMonths(entry!.started_at).map((m) => m.year)));
      const { data, error } = await supabase
        .from("timesheet_periods")
        .select("period_year, period_month, status")
        .eq("company_id", entry!.company_id)
        .eq("employee_id", entry!.user_id)
        .in("period_year", years);
      if (error) throw error;
      return (data ?? []) as PeriodStatusRow[];
    },
  });
  const closed = !!entry && isPunchPeriodClosed(entry.started_at, periodsQ.data ?? []);

  // Tarefas candidatas (só para mover): do mesmo funcionário, 3 dias à volta do ponto.
  const candidatesQ = useQuery({
    queryKey: ["punch-correction-candidates", entry?.id],
    enabled: open && mode === "move" && !!entry,
    queryFn: async (): Promise<CandidateTask[]> => {
      const w = moveSearchWindow(entry!.started_at);
      const { data, error } = await supabase
        .from("tasks")
        .select("id, title, status, assigned_to, client_id, scheduled_for, recurrence_date, due_at, deleted_at")
        .eq("company_id", entry!.company_id)
        .eq("assigned_to", entry!.user_id)
        .is("deleted_at", null)
        .or(
          `and(scheduled_for.gte.${w.fromIso},scheduled_for.lte.${w.toIso}),` +
            `and(recurrence_date.gte.${w.fromDate},recurrence_date.lte.${w.toDate}),` +
            `and(scheduled_for.is.null,recurrence_date.is.null,due_at.gte.${w.fromIso},due_at.lte.${w.toIso})`,
        )
        .limit(200);
      if (error) throw error;
      const tasks = ((data ?? []) as CandidateTask[]).filter((t) => t.id !== entry!.task_id);
      const ids = tasks.map((t) => t.id);
      const clientIds = Array.from(new Set(tasks.map((t) => t.client_id).filter((c): c is string => !!c)));
      const [punches, clients] = await Promise.all([
        ids.length
          ? supabase
              .from("time_entries")
              .select("task_id")
              .eq("company_id", entry!.company_id)
              .eq("user_id", entry!.user_id)
              .is("voided_at", null)
              .in("task_id", ids)
          : Promise.resolve({ data: [], error: null }),
        clientIds.length
          ? supabase.from("clients").select("id, name").eq("company_id", entry!.company_id).in("id", clientIds)
          : Promise.resolve({ data: [], error: null }),
      ]);
      if (punches.error) throw punches.error;
      const withPunch = new Set(((punches.data ?? []) as Array<{ task_id: string | null }>).map((p) => p.task_id));
      const clientName = new Map(((clients.data ?? []) as Array<{ id: string; name: string }>).map((c) => [c.id, c.name]));
      return sortByProximity(
        tasks.map((t) => ({ ...t, hasPunch: withPunch.has(t.id), clientName: t.client_id ? clientName.get(t.client_id) : null })),
        entry!.started_at,
      );
    },
  });

  const candidates = useMemo(
    () =>
      (candidatesQ.data ?? []).map((t) => ({
        task: t,
        problem: entry ? moveTargetProblem(entry, t) : null,
      })),
    [candidatesQ.data, entry],
  );

  const reasonError = punchReasonError(reason);
  const entryProblem =
    mode === "move" && entry
      ? entry.voided_at
        ? "Este ponto está anulado: restaure-o antes de o mover."
        : !entry.ended_at
          ? "O ponto ainda está aberto: feche-o antes de o mover."
          : null
      : mode === "restore" && entry && !entry.voided_at
        ? "Este ponto não está anulado."
        : null;
  const canSubmit =
    !!entry && !reasonError && !closed && !entryProblem && (mode !== "move" || !!targetId) && !periodsQ.isLoading;

  const save = useMutation({
    mutationFn: async () => {
      const r = reason.trim();
      if (mode === "move") return punchAdminMoveToTask(entry!.id, targetId!, r);
      if (mode === "void") return punchAdminVoidForRedo(entry!.id, r);
      return punchAdminRestoreVoid(entry!.id, r);
    },
    onSuccess: () => {
      toast.success(tr(MODE_TEXT[mode].done));
      qc.invalidateQueries({ queryKey: ["punch-admin-list"] });
      qc.invalidateQueries({ queryKey: ["punch-audit"] });
      qc.invalidateQueries({ queryKey: ["punch-voided-list"] });
      qc.invalidateQueries({ queryKey: ["tasks"] });
      onDone?.();
      onOpenChange(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const text = MODE_TEXT[mode];
  const when = entry
    ? `${formatInTz(entry.started_at, timeZone)}${entry.ended_at && !entry.voided_at ? ` – ${formatInTz(entry.ended_at, timeZone, { timeOnly: true })}` : ""}`
    : "";

  return (
    <Dialog open={open} onOpenChange={(o) => !save.isPending && onOpenChange(o)}>
      <DialogContent size={mode === "move" ? "md" : "sm"}>
        <ModalHeader icon={ICON[mode]} title={tr(text.title)} description={tr(text.description)} />
        <ModalBody className="space-y-4">
          <ModalSection title={entry?.taskTitle ?? tr("Sem tarefa")} description={entry?.employeeName ?? undefined}>
            <div className="space-y-1 text-xs text-muted-foreground">
              <div>{when}</div>
              {!entry?.voided_at && <div>{tr("Efetivo:")} {minutesLabel(entry?.effective_minutes)}</div>}
              {entry?.void_reason && (
                <div>
                  {tr("Motivo da anulação:")} {entry.void_reason}
                </div>
              )}
            </div>
          </ModalSection>

          {closed && (
            <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {tr("A folha deste mês já está fechada: este ponto não pode ser alterado.")}
            </p>
          )}
          {entryProblem && (
            <p role="alert" className="rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-sm">
              {tr(entryProblem)}
            </p>
          )}

          {mode === "move" && !entryProblem && (
            <div className="space-y-1.5">
              <Label>{tr("Tarefa certa *")}</Label>
              {candidatesQ.isLoading ? (
                <p className="text-sm text-muted-foreground">{tr("A carregar tarefas…")}</p>
              ) : candidatesQ.isError ? (
                <p className="text-sm text-destructive">{tr("Não foi possível carregar as tarefas.")}</p>
              ) : candidates.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {tr("Não há outras tarefas deste funcionário 3 dias antes ou depois do ponto.")}
                </p>
              ) : (
                <ul className="max-h-64 space-y-1 overflow-y-auto rounded-md border border-border p-1" data-testid="move-candidates">
                  {candidates.map(({ task, problem }) => {
                    const selected = targetId === task.id;
                    const at = task.scheduled_for
                      ? formatInTz(task.scheduled_for, timeZone)
                      : task.recurrence_date ?? (task.due_at ? formatInTz(task.due_at, timeZone) : tr("Sem data"));
                    return (
                      <li key={task.id}>
                        <button
                          type="button"
                          disabled={!!problem}
                          title={problem ? tr(problem) : undefined}
                          onClick={() => setTargetId(task.id)}
                          aria-pressed={selected}
                          className={`w-full rounded px-3 py-2 text-left text-sm transition-colors ${
                            selected ? "bg-primary/10 ring-1 ring-primary" : "hover:bg-muted"
                          } disabled:cursor-not-allowed disabled:opacity-50`}
                        >
                          <div className="font-medium">{task.title}</div>
                          <div className="text-xs text-muted-foreground">
                            {[task.clientName, at, tr(STATUS_LABELS[task.status as TaskStatus] ?? task.status)]
                              .filter(Boolean)
                              .join(" · ")}
                            {problem ? ` · ${tr(problem)}` : ""}
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="punch-correction-reason">{tr("Motivo *")}</Label>
            <Textarea
              id="punch-correction-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              placeholder={tr("Ex.: bateu o ponto na tarefa errada")}
            />
            {reason.length > 0 && reasonError && <p className="text-xs text-destructive">{tr(reasonError)}</p>}
          </div>
        </ModalBody>
        <ModalFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={save.isPending}>
            {tr("Cancelar")}
          </Button>
          <Button
            variant={mode === "void" ? "destructive" : "default"}
            onClick={() => save.mutate()}
            disabled={!canSubmit || save.isPending}
            data-testid={`punch-correction-${mode}`}
          >
            {save.isPending ? tr("A guardar…") : tr(text.action)}
          </Button>
        </ModalFooter>
      </DialogContent>
    </Dialog>
  );
}
