/**
 * 29/11/2026 — "Replicar selecionadas": copia as tarefas escolhidas para outra
 * data, com horário editável por tarefa e opção de recorrência. As originais
 * não mudam. Regras em src/lib/tasks/bulk-replicate.ts.
 */
import { useEffect, useMemo, useState } from "react";
import { Copy, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, ModalBody, ModalFooter, ModalHeader } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { checkTaskScheduleConflicts, type TaskScheduleConflict } from "@/lib/tasks";
import { formatWallDate, formatWallTime } from "@/lib/wall-clock";
import {
  addDays,
  applyReplicate,
  conflictProposals,
  defaultItems,
  shiftItemsTo,
  sourceDate,
  validateReplicate,
  weekdayOf,
  type ReplicateFrequency,
  type ReplicateItem,
  type ReplicateResult,
  type ReplicateSource,
} from "@/lib/tasks/bulk-replicate";

const WEEKDAY = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const fmtDay = (d: string) => `${WEEKDAY[weekdayOf(d)]} ${d.slice(8, 10)}/${d.slice(5, 7)}`;

const FREQ_LABEL: Record<ReplicateFrequency, string> = {
  none: "Não repetir (só uma cópia)",
  daily: "Todos os dias",
  weekly: "Toda semana (no mesmo dia da semana)",
  biweekly: "Quinzenal (semana sim, semana não)",
  monthly: "Todo mês (no mesmo dia do mês)",
};

export function ReplicateTasksDialog({
  open,
  onOpenChange,
  tasks,
  companyId,
  userId,
  memberName,
  clientName,
  onDone,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tasks: ReplicateSource[];
  companyId: string;
  userId: string;
  memberName: (id: string | null) => string;
  clientName: (id: string | null) => string;
  onDone: (result: ReplicateResult) => void;
}) {
  const firstSourceDay = useMemo(
    () =>
      tasks
        .map(sourceDate)
        .filter((d): d is string => !!d)
        .sort()[0] ?? "",
    [tasks],
  );
  const [target, setTarget] = useState("");
  const [items, setItems] = useState<ReplicateItem[]>([]);
  const [frequency, setFrequency] = useState<ReplicateFrequency>("none");
  const [endDate, setEndDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [conflicts, setConflicts] = useState<TaskScheduleConflict[] | null>(null);

  // Ao abrir: destino = uma semana depois da primeira tarefa selecionada.
  useEffect(() => {
    if (!open) return;
    const t = firstSourceDay ? addDays(firstSourceDay, 7) : "";
    setTarget(t);
    setItems(defaultItems(tasks, t));
    setFrequency("none");
    setEndDate("");
    setConflicts(null);
    // Só ao abrir: um refetch da lista não pode apagar o que o gestor já mudou.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const skippedNoDate = tasks.length - items.length;
  const options = { frequency, endDate: frequency === "none" ? null : endDate || null };
  const errors = validateReplicate(items, options);

  const patch = (i: number, p: Partial<ReplicateItem>) => {
    setConflicts(null);
    setItems((list) => list.map((it, j) => (j === i ? { ...it, ...p } : it)));
  };

  const run = async (force: boolean) => {
    if (errors.length > 0) return;
    setBusy(true);
    try {
      if (!force) {
        const found = await checkTaskScheduleConflicts(companyId, conflictProposals(items));
        if (found.length > 0) {
          setConflicts(found);
          return;
        }
      }
      const result = await applyReplicate(items, options, { companyId, userId });
      const parts: string[] = [];
      if (frequency === "none") {
        parts.push(`${result.created} tarefa(s) criada(s)`);
        if (result.skippedDuplicates) parts.push(`${result.skippedDuplicates} já existia(m) e não foi(ram) duplicada(s)`);
      } else {
        parts.push(`${result.seriesCreated} recorrência(s) criada(s), ${result.generated} tarefa(s) gerada(s)`);
        if (result.seriesExisting) parts.push(`${result.seriesExisting} recorrência(s) já existia(m)`);
      }
      if (result.failures.length > 0) toast.warning(`${parts.join(" · ")}. Falhas: ${result.failures.join("; ")}`, { duration: 15000 });
      else toast.success(parts.join(" · "));
      onDone(result);
      onOpenChange(false);
    } catch (err) {
      toast.error((err as Error).message || "Não foi possível replicar as tarefas.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !busy && onOpenChange(v)}>
      <DialogContent size="xl">
        <ModalHeader
          icon={Copy}
          title={`Replicar ${tasks.length} tarefa(s)`}
          description="Cria cópias noutra data. As tarefas originais não mudam."
        />
        <ModalBody className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="replicate-target">Primeira tarefa vai para</Label>
              <Input
                id="replicate-target"
                type="date"
                value={target}
                data-testid="replicate-target"
                onChange={(e) => {
                  setTarget(e.target.value);
                  setItems((list) => shiftItemsTo(list, e.target.value));
                  setConflicts(null);
                }}
              />
              <p className="text-xs text-muted-foreground">
                As outras mantêm a distância em dias (ex.: uma semana inteira vai para a semana escolhida).
              </p>
            </div>
            <div className="space-y-1.5">
              <Label>Repetir</Label>
              <Select value={frequency} onValueChange={(v) => {
                  setFrequency(v as ReplicateFrequency);
                  setConflicts(null);
                }}>
                <SelectTrigger data-testid="replicate-frequency">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(FREQ_LABEL) as ReplicateFrequency[]).map((f) => (
                    <SelectItem key={f} value={f}>
                      {FREQ_LABEL[f]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {frequency !== "none" && (
                <div className="flex items-center gap-2 pt-1">
                  <Label htmlFor="replicate-end" className="whitespace-nowrap text-xs">
                    Até
                  </Label>
                  <Input
                    id="replicate-end"
                    type="date"
                    value={endDate}
                    min={target || undefined}
                    onChange={(e) => setEndDate(e.target.value)}
                  />
                  {!endDate && <span className="text-xs text-muted-foreground">sem fim (12 meses)</span>}
                </div>
              )}
            </div>
          </div>

          <div className="space-y-2" data-testid="replicate-items">
            {items.map((it, i) => (
              <div
                key={it.source.id}
                className="grid grid-cols-2 items-end gap-2 rounded-lg border border-border p-2 text-sm sm:grid-cols-[minmax(0,1fr)_9rem_6rem_6rem_2rem]"
              >
                <div className="col-span-2 min-w-0 sm:col-span-1">
                  <p className="truncate font-medium" title={it.source.title}>
                    {it.source.title}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {memberName(it.source.assigned_to)} · {clientName(it.source.client_id)} · original{" "}
                    {formatWallDate(it.source.scheduled_for)} {formatWallTime(it.source.scheduled_for)}
                  </p>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Data ({fmtDay(it.date)})</Label>
                  <Input type="date" className="h-8" value={it.date} onChange={(e) => patch(i, { date: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Início</Label>
                  <Input
                    type="time"
                    className="h-8"
                    value={it.startTime}
                    data-testid="replicate-start"
                    onChange={(e) => patch(i, { startTime: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Fim</Label>
                  <Input
                    type="time"
                    className="h-8"
                    value={it.endTime}
                    data-testid="replicate-end-time"
                    onChange={(e) => patch(i, { endTime: e.target.value })}
                  />
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  aria-label="Não replicar esta"
                  title="Não replicar esta"
                  onClick={() => setItems((list) => list.filter((_, j) => j !== i))}
                >
                  ×
                </Button>
              </div>
            ))}
          </div>

          {skippedNoDate > 0 && (
            <p className="text-xs text-muted-foreground">
              {skippedNoDate} tarefa(s) sem data não entram na cópia.
            </p>
          )}
          {errors.length > 0 && items.length > 0 && (
            <ul className="list-disc pl-5 text-xs text-destructive">
              {errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          )}
          {conflicts && (
            <div className="space-y-1 rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900" data-testid="replicate-conflicts">
              <p className="font-semibold">Já há tarefas nestes horários:</p>
              <ul className="list-disc pl-5">
                {conflicts.map((c) => (
                  <li key={`${c.assignee_id}-${c.conflicting_task_id}-${c.proposed_start}`}>
                    {c.assignee_name ?? memberName(c.assignee_id)}: {c.conflicting_title}
                    {c.conflicting_client_name ? ` (${c.conflicting_client_name})` : ""} —{" "}
                    {formatWallDate(c.conflicting_start)} {formatWallTime(c.conflicting_start)}–
                    {formatWallTime(c.conflicting_end)}
                  </li>
                ))}
              </ul>
              <p>Mude o horário acima ou crie mesmo assim.</p>
            </div>
          )}
        </ModalBody>
        <ModalFooter>
          <Button variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          {conflicts ? (
            <Button disabled={busy || errors.length > 0} onClick={() => void run(true)} data-testid="replicate-force">
              {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Criar mesmo assim
            </Button>
          ) : (
            <Button disabled={busy || errors.length > 0} onClick={() => void run(false)} data-testid="replicate-confirm">
              {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {frequency === "none" ? `Criar ${items.length} cópia(s)` : `Criar ${items.length} recorrência(s)`}
            </Button>
          )}
        </ModalFooter>
      </DialogContent>
    </Dialog>
  );
}
