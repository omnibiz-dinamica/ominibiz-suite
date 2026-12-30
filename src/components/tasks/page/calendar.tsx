// Tarefas · calendário (dia/semana/mês) e cartões de tarefa/férias (extraído de app.tarefas.tsx).

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Calendar as DatePicker } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { pt as ptLocale } from "react-day-picker/locale";
import { toast } from "sonner";
import { RecordHistoryMenu } from "@/components/history/RecordHistoryMenu";
import { Lock, GripVertical, Clock, Pencil, Repeat, UserCog, Users, Trash2, CalendarDays, Building2, ChevronLeft, ChevronRight, FileText, Info as InfoIcon, MapPin as MapPinIcon, ChevronDown as ChevronDownIcon, StickyNote, FileDown } from "lucide-react";
import { STATUS_LABELS, STATUS_TONE, type TaskRow, availableActions, formatStartedLateMinutes, isVisuallyLate, resolveOperationalStatus, startedLateMinutes, AUTO_RECURRENCE_BADGE_LABEL, AUTO_RECURRENCE_BADGE_TITLE } from "@/lib/tasks";

import { currentTaskCancellation, currentTaskRefusal } from "@/lib/task-refusal-view";

import { taskCalendarDateKey, tasksForCalendarDay } from "@/lib/tasks/calendar-filter";
import { downloadCalendarPdf, planCalendarPdf } from "@/lib/tasks/calendar-pdf";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { sortTasksForList } from "@/lib/tasks/list-order";
import { taskOperationalDay } from "@/lib/tasks/dashboard-counters";
import { wallISOToDateInput, formatWallDate, formatWallTime, formatLocalTime } from "@/lib/wall-clock";
import { ClientOption, clientAddressCache, taskClientInstructions, taskHeading, ApprovedVacation, CalendarMode, taskMemberName, RowHandlers, tasksRouteApi, splitClientHeading, weekColumnsTemplate } from "./shared";
import type { CSSProperties } from "react";
import { FilterChip, TaskRefusalHistory, PauseSummary, ActionButton, CompletionNoteBlock, ClientFilterEmptyState } from "./list";
import { tr } from "@/i18n";
import { findOverlappingTasks } from "@/lib/tasks/schedule-conflicts";

/* SUP-2026-000348 (10/12/2026): tarefas sobrepostas a vermelho enquanto o problema existir. */
const OverlapContext = createContext<Map<string, TaskRow[]>>(new Map());
/* SUP-2026-000350: tarefas com notas da gestão (só gestores; sem o SQL fica vazio). */
const ManagerNotesContext = createContext<Set<string>>(new Set());
function useManagerNoteIds(tasks: TaskRow[]): Set<string> {
  const { isManager, isOwner, isSuperAdmin } = useAuth();
  const allowed = isManager || isOwner || isSuperAdmin;
  const ids = useMemo(() => tasks.map((t) => t.id).sort(), [tasks]);
  const q = useQuery({
    queryKey: ["task-manager-note-ids", ids.length, ids[0] ?? "", ids[ids.length - 1] ?? ""],
    enabled: allowed && ids.length > 0,
    staleTime: 60_000,
    queryFn: async () => {
      const found = new Set<string>();
      for (let i = 0; i < ids.length; i += 200) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const { data, error } = await (supabase as any)
          .from("task_manager_notes")
          .select("task_id")
          .in("task_id", ids.slice(i, i + 200));
        if (error) return found; // tabela ainda não existe ou sem permissão: sem ícone
        for (const r of (data ?? []) as { task_id: string }[]) found.add(r.task_id);
      }
      return found;
    },
  });
  return q.data ?? new Set<string>();
}
function ManagerNoteBadge({ taskId }: { taskId: string }) {
  if (!useContext(ManagerNotesContext).has(taskId)) return null;
  return (
    <div
      className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800"
      title={tr("Há notas da gestão nesta tarefa (abra a tarefa para ver)")}
      data-testid="task-manager-note-badge"
    >
      <Lock className="h-3 w-3" aria-hidden /> {tr("Notas da gestão")}
    </div>
  );
}
function ManagerNoteIcon({ taskId }: { taskId: string }) {
  if (!useContext(ManagerNotesContext).has(taskId)) return null;
  return <Lock className="mr-0.5 inline h-3 w-3 align-[-2px] text-amber-700" aria-label={tr("Tem notas da gestão")} />;
}
function useTaskOverlaps(taskId: string): TaskRow[] {
  return useContext(OverlapContext).get(taskId) ?? [];
}
function overlapTitle(others: TaskRow[]): string {
  if (others.length === 0) return "";
  const list = others
    .map((o) => `${formatWallTime(o.scheduled_for)}–${formatWallTime(o.scheduled_end)} ${taskHeading(o)}`)
    .join("; ");
  return `\n⚠ ${tr("Sobreposta com")}: ${list}`;
}

/** 24/11/2026: evento do arrastar com o dedo (tablet/telemóvel sem arrastar nativo). */
export const TOUCH_DROP_EVENT = "omnibiz:task-touch-drop";

/**
 * Arrastar com o dedo a partir da pega do cartão: segue o dedo, realça o dia por
 * baixo (data-drop-date / data-drop-assignee) e, ao largar, envia TOUCH_DROP_EVENT.
 * Com rato não faz nada (o arrastar nativo continua a funcionar).
 */
export function startTouchTaskDrag(event: React.PointerEvent<HTMLElement>, taskId: string, label: string) {
  if (event.pointerType === "mouse") return;
  event.preventDefault();
  event.stopPropagation();
  const ghost = document.createElement("div");
  ghost.textContent = label;
  ghost.setAttribute("data-testid", "touch-drag-ghost");
  Object.assign(ghost.style, {
    position: "fixed",
    zIndex: "9999",
    pointerEvents: "none",
    maxWidth: "220px",
    padding: "6px 10px",
    borderRadius: "8px",
    background: "hsl(var(--primary))",
    color: "hsl(var(--primary-foreground))",
    fontSize: "13px",
    fontWeight: "600",
    boxShadow: "0 6px 18px rgba(0,0,0,.25)",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  } as Partial<CSSStyleDeclaration>);
  document.body.appendChild(ghost);
  const place = (x: number, y: number) => {
    ghost.style.left = `${x + 14}px`;
    ghost.style.top = `${y + 14}px`;
  };
  const zoneAt = (x: number, y: number) =>
    (document.elementFromPoint(x, y) as HTMLElement | null)?.closest<HTMLElement>("[data-drop-date]") ?? null;
  let lastZone: HTMLElement | null = null;
  const highlight = (zone: HTMLElement | null) => {
    if (zone === lastZone) return;
    lastZone?.classList.remove("ring-2", "ring-primary");
    zone?.classList.add("ring-2", "ring-primary");
    lastZone = zone;
  };
  place(event.clientX, event.clientY);
  const onMove = (ev: PointerEvent) => {
    ev.preventDefault();
    place(ev.clientX, ev.clientY);
    highlight(zoneAt(ev.clientX, ev.clientY));
    if (ev.clientY < 70) window.scrollBy(0, -18);
    else if (ev.clientY > window.innerHeight - 70) window.scrollBy(0, 18);
  };
  const finish = (ev: PointerEvent) => {
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", finish);
    window.removeEventListener("pointercancel", finish);
    highlight(null);
    ghost.remove();
    if (ev.type !== "pointerup") return;
    const zone = zoneAt(ev.clientX, ev.clientY);
    const dateKey = zone?.dataset.dropDate;
    if (!dateKey) return;
    window.dispatchEvent(
      new CustomEvent(TOUCH_DROP_EVENT, {
        detail: { taskId, dateKey, assigneeId: zone?.dataset.dropAssignee || null },
      }),
    );
  };
  window.addEventListener("pointermove", onMove, { passive: false });
  window.addEventListener("pointerup", finish);
  window.addEventListener("pointercancel", finish);
}

export function TaskPlanningCalendar(props: Parameters<typeof TaskPlanningCalendarInner>[0]) {
  const overlaps = useMemo(() => findOverlappingTasks(props.tasks), [props.tasks]);
  const noteIds = useManagerNoteIds(props.tasks);
  return (
    <OverlapContext.Provider value={overlaps}>
      <ManagerNotesContext.Provider value={noteIds}>
        <TaskPlanningCalendarInner {...props} />
      </ManagerNotesContext.Provider>
    </OverlapContext.Provider>
  );
}

function TaskPlanningCalendarInner({
  tasks,
  vacations,
  members,
  clients,
  groupBy,
  seedAssigneeIds,
  clientFilterActive = false,
  otherFiltersActive = false,
  onClearClientFilter,
  ...handlers
}: RowHandlers & {
  tasks: TaskRow[];
  vacations: ApprovedVacation[];
  members: { id: string; full_name: string | null }[];
  clients: ClientOption[];
  groupBy: "assignee" | "client" | "all";
  /** Colaboradores que devem aparecer mesmo sem tarefas no período. */
  seedAssigneeIds?: string[];
  /** Com filtro de cliente: só aparecem grupos com tarefas no período exibido. */
  clientFilterActive?: boolean;
  otherFiltersActive?: boolean;
  onClearClientFilter?: () => void;
}) {
  const [mode, setMode] = useState<CalendarMode>("week");
  // 24/11/2026 (tablet): arrastar com o dedo — o cartão avisa onde foi largado.
  useEffect(() => {
    const onTouchDrop = (event: Event) => {
      const detail = (event as CustomEvent<{ taskId: string; dateKey: string; assigneeId: string | null }>).detail;
      if (detail?.taskId && detail.dateKey && handlers.isManager) {
        handlers.onMoveDate(detail.taskId, detail.dateKey, detail.assigneeId);
      }
    };
    window.addEventListener(TOUCH_DROP_EVENT, onTouchDrop);
    return () => window.removeEventListener(TOUCH_DROP_EVENT, onTouchDrop);
  }, [handlers]);
  const [cursor, setCursor] = useState(() => new Date());
  // 30/12/2026: escolher a semana (ou dia/mês/ano) diretamente num calendário.
  const [pickerOpen, setPickerOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const { currentCompanyId } = useAuth();
  // Notificação: posiciona o calendário na data da tarefa aberta.
  const calendarFocusTaskId = tasksRouteApi.useSearch().task;
  const calendarFocusDay = useMemo(() => {
    const focused = calendarFocusTaskId ? tasks.find((t) => t.id === calendarFocusTaskId) : undefined;
    return focused ? taskOperationalDay(focused) : null;
  }, [calendarFocusTaskId, tasks]);
  useEffect(() => {
    if (calendarFocusDay && /^\d{4}-\d{2}-\d{2}$/.test(calendarFocusDay)) {
      setCursor(new Date(`${calendarFocusDay}T12:00:00`));
    }
  }, [calendarFocusDay]);
  const memberName = (id: string | null) => taskMemberName(members, id, "Sem responsável");
  const clientName = (id: string | null) =>
    clients.find((c) => c.id === id)?.name ?? (id ? id.slice(0, 8) : "Sem cliente");
  const dateKey = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  const startOfWeek = (date: Date) => {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const offset = (d.getDay() + 6) % 7;
    d.setDate(d.getDate() - offset);
    return d;
  };
  const addDays = (date: Date, days: number) => {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    d.setDate(d.getDate() + days);
    return d;
  };
  const tasksForKey = (list: TaskRow[], key: string) => tasksForCalendarDay(list, key);
  const vacationsForKey = (list: ApprovedVacation[], key: string) =>
    list.filter((vacation) => vacation.start_date <= key && vacation.end_date >= key);
  const addPeriod = (direction: -1 | 1) => {
    setCursor((current) => {
      const next = new Date(current);
      if (mode === "day") next.setDate(next.getDate() + direction);
      if (mode === "week") next.setDate(next.getDate() + direction * 7);
      if (mode === "month") next.setMonth(next.getMonth() + direction);
      if (mode === "year") next.setFullYear(next.getFullYear() + direction);
      return next;
    });
  };
  const periodLabel = useMemo(() => {
    if (mode === "day") {
      return cursor.toLocaleDateString("pt-PT", { weekday: "long", day: "2-digit", month: "long", year: "numeric" });
    }
    if (mode === "week") {
      const start = startOfWeek(cursor);
      const end = addDays(start, 6);
      return `${start.toLocaleDateString("pt-PT", { day: "2-digit", month: "short" })} - ${end.toLocaleDateString("pt-PT", { day: "2-digit", month: "short", year: "numeric" })}`;
    }
    if (mode === "month") {
      return cursor.toLocaleDateString("pt-PT", { month: "long", year: "numeric" });
    }
    return cursor.toLocaleDateString("pt-PT", { year: "numeric" });
  }, [cursor, mode]);
  const weekDays = Array.from({ length: 7 }, (_, index) => addDays(startOfWeek(cursor), index));
  const monthDays = useMemo(() => {
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const gridStart = startOfWeek(first);
    return Array.from({ length: 42 }, (_, index) => addDays(gridStart, index));
  }, [cursor]);
  const yearMonths = useMemo(
    () => Array.from({ length: 12 }, (_, month) => new Date(cursor.getFullYear(), month, 1)),
    [cursor],
  );

  // Intervalo visível do período (dia, semana, grelha do mês ou ano).
  const [rangeStart, rangeEnd] = (() => {
    if (mode === "day") return [dateKey(cursor), dateKey(cursor)];
    if (mode === "week") return [dateKey(weekDays[0]), dateKey(weekDays[6])];
    if (mode === "month") return [dateKey(monthDays[0]), dateKey(monthDays[41])];
    return [`${cursor.getFullYear()}-01-01`, `${cursor.getFullYear()}-12-31`];
  })();
  const inRange = (task: TaskRow) => {
    const k = taskCalendarDateKey(task);
    return !!k && k >= rangeStart && k <= rangeEnd;
  };

  const groups = new Map<string, TaskRow[]>();
  // Na vista por colaborador, toda a equipa aparece — quem não tem tarefas no
  // período fica com o bloco vazio, sem desaparecer da lista.
  if (groupBy === "assignee" && !clientFilterActive) {
    for (const id of seedAssigneeIds ?? []) if (!groups.has(id)) groups.set(id, []);
  }

  for (const task of tasks) {
    const key =
      groupBy === "all"
        ? "__all__"
        : groupBy === "assignee"
          ? (task.assigned_to ?? "__unassigned__")
          : (task.client_id ?? "__no_client__");
    const list = groups.get(key) ?? [];
    list.push(task);
    groups.set(key, list);
  }
  for (const vacation of clientFilterActive ? [] : vacations) {
    const key = groupBy === "all" ? "__all__" : groupBy === "assignee" ? vacation.user_id : "__no_client__";
    if (!groups.has(key)) groups.set(key, []);
  }
  // Filtro de cliente: esconder grupos sem tarefas no período exibido.
  if (clientFilterActive) {
    for (const [key, list] of groups) if (!list.some(inRange)) groups.delete(key);
  }
  const groupEntries = Array.from(groups.entries()).sort(([a], [b]) => {
    const labelA =
      groupBy === "all"
        ? "Meu calendário"
        : groupBy === "assignee"
          ? memberName(a === "__unassigned__" ? null : a)
          : clientName(a === "__no_client__" ? null : a);
    const labelB =
      groupBy === "all"
        ? "Meu calendário"
        : groupBy === "assignee"
          ? memberName(b === "__unassigned__" ? null : b)
          : clientName(b === "__no_client__" ? null : b);
    return labelA.localeCompare(labelB);
  });

  // 22/11/2026: PDF da semana mostrada — selecionadas ou, sem seleção, todas as do calendário.
  const exportWeekPdf = async () => {
    const plan = planCalendarPdf({
      tasks,
      selectedIds: handlers.selectedTaskIds,
      anyDayOfWeek: dateKey(cursor),
      groupBy,
      memberName,
      clientName,
    });
    if (plan.taskCount === 0) {
      toast.error(
        plan.source === "selecionadas"
          ? "Nenhuma das tarefas selecionadas está nesta semana."
          : "Não há tarefas nesta semana.",
      );
      return;
    }
    setExporting(true);
    try {
      type CompanyBrand = { name?: string | null; primary_color?: string | null };
      let company: CompanyBrand | null = null;
      if (currentCompanyId) {
        const { data } = await supabase
          .from("companies")
          .select("*")
          .eq("id", currentCompanyId)
          .maybeSingle();
        company = (data as CompanyBrand | null) ?? null;
      }
      await downloadCalendarPdf(plan, {
        groupBy,
        companyName: company?.name ?? null,
        primaryColor: company?.primary_color ?? null,
      });
      toast.success(tr("PDF da semana com {{n}} tarefa(s).", { n: plan.taskCount }));
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setExporting(false);
    }
  };
  const selectedCount = handlers.selectedTaskIds?.size ?? 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-card px-3 py-3">
        <div className="inline-flex overflow-hidden rounded-md border border-border">
          <Button type="button" variant="ghost" size="sm" title={tr("Periodo anterior")} onClick={() => addPeriod(-1)}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => setCursor(new Date())}>
            {tr("Hoje")}
          </Button>
          <Button type="button" variant="ghost" size="sm" title={tr("Proximo periodo")} onClick={() => addPeriod(1)}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
        <div className="min-w-48 flex-1">
          <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                data-testid="calendar-period-picker"
                className="h-9 max-w-full justify-start gap-2 text-sm font-semibold capitalize"
                title={tr("Escolher a data")}
              >
                <CalendarDays className="h-4 w-4 shrink-0" />
                <span className="truncate">{periodLabel}</span>
                <ChevronDownIcon className="h-4 w-4 shrink-0 opacity-60" />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-auto p-0">
              <p className="px-3 pt-3 text-xs text-muted-foreground">
                {mode === "week"
                  ? tr("Toque num dia para ver a semana dele (segunda a domingo).")
                  : mode === "month"
                    ? tr("Toque num dia para ver o mês dele.")
                    : mode === "year"
                      ? tr("Toque num dia para ver o ano dele.")
                      : tr("Toque no dia que quer ver.")}
              </p>
              <DatePicker
                mode="single"
                locale={ptLocale}
                weekStartsOn={1}
                showWeekNumber={mode === "week"}
                captionLayout="dropdown"
                startMonth={new Date(cursor.getFullYear() - 3, 0)}
                endMonth={new Date(cursor.getFullYear() + 3, 11)}
                selected={cursor}
                defaultMonth={cursor}
                modifiers={mode === "week" ? { semana: { from: weekDays[0], to: weekDays[6] } } : undefined}
                modifiersClassNames={{ semana: "bg-primary/15 rounded-none first:rounded-l-md last:rounded-r-md" }}
                onSelect={(day) => {
                  if (!day) return;
                  setCursor(day);
                  setPickerOpen(false);
                }}
              />
            </PopoverContent>
          </Popover>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              ["day", "Dia"],
              ["week", "Semana"],
              ["month", "Mes"],
              ["year", "Ano"],
            ] as const
          ).map(([key, label]) => (
            <FilterChip key={key} label={label} active={mode === key} onClick={() => setMode(key)} />
          ))}
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          data-testid="calendar-export-pdf"
          disabled={exporting}
          title={
            selectedCount > 0
              ? tr("PDF da semana só com as {{n}} tarefa(s) selecionada(s)", { n: selectedCount })
              : tr("PDF da semana com todas as tarefas do calendário")
          }
          onClick={() => void exportWeekPdf()}
        >
          <FileDown className="mr-1 h-4 w-4" />
          {exporting ? tr("A gerar…") : selectedCount > 0 ? tr("PDF da semana ({{n}})", { n: selectedCount }) : tr("PDF da semana")}
        </Button>
      </div>

      {clientFilterActive && groupEntries.length === 0 && (
        <ClientFilterEmptyState withOtherFilters={otherFiltersActive} onClear={onClearClientFilter} />
      )}
      {/* SUP-306: na vista Dia, um quadrado por colaborador/cliente lado a lado (como no Mês). */}
      <div
        className={
          mode === "day" && groupBy !== "all"
            ? "grid items-start gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4"
            : "contents"
        }
        data-testid="calendar-groups"
      >
      {groupEntries.map(([key, groupTasks]) => {
        const groupVacations =
          groupBy === "all"
            ? vacations
            : groupBy === "assignee"
              ? vacations.filter((vacation) => vacation.user_id === key)
              : key === "__no_client__"
                ? vacations
                : [];
        // 24/11/2026: largar uma tarefa na linha de outra pessoa passa-a para essa pessoa.
        const laneAssigneeId = groupBy === "assignee" && key !== "__unassigned__" ? key : null;
        const title =
          groupBy === "all"
            ? "Meu calendário"
            : groupBy === "assignee"
              ? memberName(key === "__unassigned__" ? null : key)
              : clientName(key === "__no_client__" ? null : key);

        return (
          <section key={key} className="rounded-2xl border border-border bg-card">
            <div className="flex items-center gap-3 border-b border-border px-5 py-4">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary-ink">
                {groupBy === "all" ? (
                  <CalendarDays className="h-4 w-4" />
                ) : groupBy === "assignee" ? (
                  <Users className="h-4 w-4" />
                ) : (
                  <Building2 className="h-4 w-4" />
                )}
              </span>
              <div>
                <h2 className="font-display text-base font-semibold">{title}</h2>
                <p className="text-xs text-muted-foreground">
                  {groupTasks.length} {groupTasks.length === 1 ? "tarefa" : "tarefas"}
                  {groupVacations.length > 0 && ` · ${groupVacations.length} período(s) de férias`}
                </p>
              </div>
            </div>

            {mode === "day" && (
              <div className="p-4">
                <CalendarDayColumn
                  label={cursor.toLocaleDateString("pt-PT", { weekday: "long", day: "2-digit", month: "2-digit" })}
                  dateKeyValue={dateKey(cursor)}
                  tasks={tasksForKey(groupTasks, dateKey(cursor))}
                  vacations={vacationsForKey(groupVacations, dateKey(cursor))}
                  members={members}
                  clients={clients}
                  groupBy={groupBy}
                  handlers={handlers}
                  dropAssigneeId={laneAssigneeId}
                />
              </div>
            )}

            {mode === "week" && (
              <div
                className="grid gap-3 p-4 lg:[grid-template-columns:var(--week-cols)]"
                style={
                  {
                    // 22/11/2026 (tablet): dias sem tarefas ficam estreitos; os outros ganham largura.
                    "--week-cols": weekColumnsTemplate(
                      weekDays.map(
                        (day) =>
                          tasksForKey(groupTasks, dateKey(day)).length +
                          vacationsForKey(groupVacations, dateKey(day)).length,
                      ),
                    ),
                  } as CSSProperties
                }
              >
                {weekDays.map((day) => (
                  <CalendarDayColumn
                    key={dateKey(day)}
                    label={day.toLocaleDateString("pt-PT", { weekday: "short", day: "2-digit", month: "2-digit" })}
                    dateKeyValue={dateKey(day)}
                    tasks={tasksForKey(groupTasks, dateKey(day))}
                    vacations={vacationsForKey(groupVacations, dateKey(day))}
                    members={members}
                    clients={clients}
                    groupBy={groupBy}
                    handlers={handlers}
                    dropAssigneeId={laneAssigneeId}
                  />
                ))}
              </div>
            )}

            {mode === "month" && (
              <div className="grid grid-cols-1 gap-2 p-4 sm:grid-cols-2 lg:grid-cols-7">
                {monthDays.map((day) => {
                  const dayTasks = tasksForKey(groupTasks, dateKey(day));
                  const dayVacations = vacationsForKey(groupVacations, dateKey(day));
                  const muted = day.getMonth() !== cursor.getMonth();
                  return (
                    <div
                      key={dateKey(day)}
                      className={`min-h-28 rounded-lg border border-border bg-background p-2 transition hover:border-primary/40 ${muted ? "opacity-50" : ""}`}
                      data-drop-date={dateKey(day)}
                      data-drop-assignee={laneAssigneeId ?? ""}
                      onDragOver={(event) => {
                        if (handlers.isManager) event.preventDefault();
                      }}
                      onDrop={(event) => {
                        if (!handlers.isManager) return;
                        event.preventDefault();
                        const taskId = event.dataTransfer.getData("text/task-id");
                        if (taskId) handlers.onMoveDate(taskId, dateKey(day), laneAssigneeId);
                      }}
                    >
                      <div className="mb-2 flex items-center justify-between text-xs">
                        <span className="font-medium">
                          {day.toLocaleDateString("pt-PT", { day: "2-digit", weekday: "short" })}
                        </span>
                        {dayTasks.length + dayVacations.length > 0 && (
                          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-primary-ink">
                            {dayTasks.length + dayVacations.length}
                          </span>
                        )}
                      </div>
                      <ul className="space-y-1">
                        {dayTasks.slice(0, 4).map((task) => (
                          <MiniTaskChip
                            key={task.id}
                            task={task}
                            startedAt={handlers.taskPunches.get(task.id)?.started_at}
                            onClick={() => handlers.onEdit(task)}
                          />
                        ))}
                        {dayVacations.map((vacation) => (
                          <MiniVacationChip key={vacation.id} vacation={vacation} />
                        ))}
                      </ul>
                      {dayTasks.length > 4 && (
                        <p className="mt-1 text-[11px] text-muted-foreground">+{dayTasks.length - 4} tarefas</p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {mode === "year" && (
              <div className="grid gap-3 p-4 md:grid-cols-3 xl:grid-cols-4">
                {yearMonths.map((month) => {
                  const monthKey = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, "0")}`;
                  const monthTasks = sortTasksForList(groupTasks).filter((task) => {
                    const source = task.scheduled_for ?? task.recurrence_date ?? task.due_at;
                    return wallISOToDateInput(source).slice(0, 7) === monthKey;
                  });
                  const monthVacations = groupVacations.filter(
                    (vacation) =>
                      vacation.start_date.slice(0, 7) <= monthKey && vacation.end_date.slice(0, 7) >= monthKey,
                  );
                  return (
                    <div key={month.getMonth()} className="min-h-36 rounded-lg border border-border bg-background p-3">
                      <div className="mb-3 flex items-center justify-between">
                        <h3 className="text-sm font-semibold capitalize">
                          {month.toLocaleDateString("pt-PT", { month: "long" })}
                        </h3>
                        <span className="text-xs text-muted-foreground">
                          {monthTasks.length + monthVacations.length}
                        </span>
                      </div>
                      <ul className="space-y-1">
                        {monthTasks.slice(0, 5).map((task) => (
                          <MiniTaskChip
                            key={task.id}
                            task={task}
                            startedAt={handlers.taskPunches.get(task.id)?.started_at}
                            onClick={() => handlers.onEdit(task)}
                          />
                        ))}
                        {monthVacations.slice(0, 5).map((vacation) => (
                          <MiniVacationChip key={vacation.id} vacation={vacation} />
                        ))}
                      </ul>
                      {monthTasks.length === 0 && monthVacations.length === 0 && (
                        <p className="text-xs text-muted-foreground">{tr("Sem tarefas ou férias")}</p>
                      )}
                      {monthTasks.length > 5 && (
                        <p className="mt-1 text-[11px] text-muted-foreground">+{monthTasks.length - 5} tarefas</p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        );
      })}
      </div>
    </div>
  );
}

export function CalendarDayColumn({
  label,
  dateKeyValue,
  tasks,
  vacations,
  members,
  clients,
  groupBy,
  handlers,
  dropAssigneeId = null,
}: {
  label: string;
  dateKeyValue: string;
  tasks: TaskRow[];
  vacations: ApprovedVacation[];
  members: { id: string; full_name: string | null }[];
  clients: ClientOption[];
  groupBy: "assignee" | "client" | "all";
  handlers: RowHandlers;
  /** 24/11/2026: na vista por colaborador, largar aqui passa a tarefa para esta pessoa. */
  dropAssigneeId?: string | null;
}) {
  return (
    <div
      className="min-h-40 min-w-0 overflow-hidden rounded-lg border border-border bg-background transition hover:border-primary/40"
      data-drop-date={dateKeyValue}
      data-drop-assignee={dropAssigneeId ?? ""}
      onDragOver={(event) => {
        if (handlers.isManager) event.preventDefault();
      }}
      onDrop={(event) => {
        if (!handlers.isManager) return;
        event.preventDefault();
        const taskId = event.dataTransfer.getData("text/task-id");
        if (taskId) handlers.onMoveDate(taskId, dateKeyValue, dropAssigneeId);
      }}
    >
      {/* 22/11/2026 (tablet): o cabeçalho nunca sai da coluna (sábado/domingo vazios). */}
      <div
        className="flex items-start justify-between gap-1 border-b border-border px-3 py-2"
        data-testid="calendar-day-header"
      >
        <div className="flex min-w-0 items-start gap-2 text-sm font-medium capitalize">
          <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 break-words">{label}</span>
        </div>
        <span className="shrink-0 text-xs text-muted-foreground">{tasks.length + vacations.length}</span>
      </div>
      {tasks.length === 0 && vacations.length === 0 ? (
        <p className="px-3 py-4 text-xs text-muted-foreground">{tr("Sem tarefas ou férias")}</p>
      ) : (
        <ul className="divide-y divide-border">
          {tasks.map((task) => (
            <CalendarTaskCard
              key={task.id}
              task={task}
              members={members}
              clients={clients}
              groupBy={groupBy}
              {...handlers}
            />
          ))}
          {vacations.map((vacation) => (
            <CalendarVacationCard key={vacation.id} vacation={vacation} />
          ))}
        </ul>
      )}
    </div>
  );
}

/** Etiqueta da programação do cliente (ex.: Klein / Grote). */
export function ScheduleNameBadge({ name }: { name?: string | null }) {
  if (!name) return null;
  return (
    <span
      className="inline-flex items-center rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary-ink"
      title={tr("Programação do cliente: {{name}}", { name })}
    >
      {name}
    </span>
  );
}

/** Botão "Ver instruções do cliente" no cartão do calendário: só aparece com texto; começa fechado. */
export function CalendarClientInstructions({ text }: { text?: string | null }) {
  const [open, setOpen] = useState(false);
  const value = (text ?? "").trim();
  if (!value) return null;
  return (
    <div className="mt-1 min-w-0">
      <button
        type="button"
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((o) => !o);
        }}
        className="inline-flex max-w-full items-center gap-1.5 rounded-md text-xs font-medium text-primary-ink hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <InfoIcon className="h-3.5 w-3.5 shrink-0" aria-hidden />
        <span className="truncate">{open ? tr("Ocultar instruções do cliente") : tr("Ver instruções do cliente")}</span>
        <ChevronDownIcon
          className={`h-3.5 w-3.5 shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>
      {open && (
        <p className="mt-1 whitespace-pre-wrap break-words rounded-md border border-border bg-muted/40 px-2.5 py-2 text-xs text-foreground">
          {value}
        </p>
      )}
    </div>
  );
}

/** Endereço do cliente com atalhos de navegação (Google Maps, Waze, Mapas) e Copiar. */
export function TaskClientAddress({ clientId }: { clientId?: string | null }) {
  const info = clientId ? clientAddressCache.get(clientId) : undefined;
  if (!info) return null;
  const hasGeo = info.lat !== null && info.lng !== null;
  const dest = hasGeo ? `${info.lat},${info.lng}` : (info.address ?? "");
  if (!dest) return null;
  const google = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}`;
  const waze = hasGeo
    ? `https://waze.com/ul?ll=${info.lat},${info.lng}&navigate=yes`
    : `https://waze.com/ul?q=${encodeURIComponent(info.address ?? "")}&navigate=yes`;
  const apple = `https://maps.apple.com/?daddr=${encodeURIComponent(dest)}`;
  const copy = () => {
    const text = info.address ?? dest;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(
        () => toast.success(tr("Endereço copiado")),
        () => toast.error(tr("Não foi possível copiar o endereço")),
      );
    } else {
      toast.error(tr("Não foi possível copiar o endereço"));
    }
  };
  const linkClass = "font-medium text-primary-ink hover:underline";
  return (
    <div className="mt-1 min-w-0 text-xs text-muted-foreground" onClick={(e) => e.stopPropagation()}>
      {info.address && (
        <div className="flex items-start gap-1">
          <MapPinIcon className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
          <span className="break-words">{info.address}</span>
        </div>
      )}
      <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1">
        <span>{tr("Ir com:")}</span>
        <a href={google} target="_blank" rel="noopener noreferrer" className={linkClass}>
          {tr("Google Maps")}
        </a>
        <a href={waze} target="_blank" rel="noopener noreferrer" className={linkClass}>
          {tr("Waze")}
        </a>
        <a href={apple} target="_blank" rel="noopener noreferrer" className={linkClass}>
          {tr("Mapas")}
        </a>
        <button type="button" onClick={copy} className={linkClass}>
          {tr("Copiar")}
        </button>
      </div>
    </div>
  );
}

/** Endereço + instruções adicionais do cliente (lista e calendário, PC e celular). */
export function TaskClientDetails({ task }: { task: { client_id?: string | null } }) {
  return (
    <>
      <TaskClientAddress clientId={task.client_id} />
      <CalendarClientInstructions text={taskClientInstructions(task)} />
    </>
  );
}

export function MiniTaskChip({ task, startedAt, onClick }: { task: TaskRow; startedAt?: string; onClick: () => void }) {
  const start = formatWallTime(task.scheduled_for);
  const lateMinutes = startedLateMinutes(task, startedAt);
  const overlaps = useTaskOverlaps(task.id);
  const overlapped = overlaps.length > 0;
  return (
    <RecordHistoryMenu entityType="task" entityId={task.id} related={[{ type: "recurrence", id: task.recurrence_id }]} title={task.title}>
    <button
      data-task-id={task.id}
      data-overlap={overlapped ? "true" : undefined}
      type="button"
      draggable={false}
      onClick={onClick}
      className={
        overlapped
          ? "block w-full truncate rounded-md border border-red-300 bg-red-100 px-2 py-1 text-left text-[11px] font-medium text-red-800 hover:bg-red-200"
          : "block w-full truncate rounded-md bg-primary/10 px-2 py-1 text-left text-[11px] font-medium text-primary-ink hover:bg-primary/15"
      }
      title={
        (lateMinutes != null
          ? `${taskHeading(task)} · Início com atraso · ${formatStartedLateMinutes(lateMinutes)}${taskClientInstructions(task) ? `\nInstruções: ${taskClientInstructions(task)}` : ""}${task.description ? `\nAnotação: ${task.description}` : ""}`
          : `${taskHeading(task)}${taskClientInstructions(task) ? `\nInstruções: ${taskClientInstructions(task)}` : ""}${task.description ? `\nAnotação: ${task.description}` : ""}`) +
        overlapTitle(overlaps)
      }
    >
      {start ? `${start} ` : ""}
      {task.schedule_name ? `[${task.schedule_name}] ` : ""}
      {taskClientInstructions(task) ? (
        <InfoIcon className="mr-0.5 inline h-3 w-3 align-[-2px]" aria-label={tr("Tem instruções do cliente")} />
      ) : null}
      {task.description ? (
        <StickyNote className="mr-0.5 inline h-3 w-3 align-[-2px]" aria-label={tr("Tem anotação")} />
      ) : null}
      <ManagerNoteIcon taskId={task.id} />
      {taskHeading(task)}
    </button>
    </RecordHistoryMenu>
  );
}

export function MiniVacationChip({ vacation }: { vacation: ApprovedVacation }) {
  return (
    <li
      className="truncate rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-left text-[11px] font-medium text-emerald-700"
      title={tr("Férias aprovadas · {{from}} → {{to}}", { from: vacation.start_date, to: vacation.end_date })}
    >
      {tr("Férias · Aprovadas")}
    </li>
  );
}

export function CalendarVacationCard({ vacation }: { vacation: ApprovedVacation }) {
  const start = formatWallDate(vacation.start_date) || vacation.start_date;
  const end = formatWallDate(vacation.end_date) || vacation.end_date;
  return (
    <li className="space-y-1 border-l-2 border-emerald-500 bg-emerald-50/70 px-3 py-3 text-emerald-800">
      <div className="text-sm font-semibold">{tr("Férias")}</div>
      <div className="text-xs">
        {start} → {end}
      </div>
      <span className="inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide">
        {tr("Aprovadas")}
      </span>
    </li>
  );
}

export function TaskCalendar(props: Parameters<typeof TaskCalendarInner>[0]) {
  const overlaps = useMemo(() => findOverlappingTasks(props.tasks), [props.tasks]);
  const noteIds = useManagerNoteIds(props.tasks);
  return (
    <OverlapContext.Provider value={overlaps}>
      <ManagerNotesContext.Provider value={noteIds}>
        <TaskCalendarInner {...props} />
      </ManagerNotesContext.Provider>
    </OverlapContext.Provider>
  );
}

function TaskCalendarInner({
  tasks,
  members,
  clients,
  groupBy,
  ...handlers
}: RowHandlers & {
  tasks: TaskRow[];
  members: { id: string; full_name: string | null }[];
  clients: ClientOption[];
  groupBy: "assignee" | "client";
}) {
  const memberName = (id: string | null) => taskMemberName(members, id);
  const clientName = (id: string | null) =>
    clients.find((c) => c.id === id)?.name ?? (id ? id.slice(0, 8) : "Sem cliente");

  const groups = new Map<string, TaskRow[]>();
  for (const task of tasks) {
    const key = groupBy === "assignee" ? (task.assigned_to ?? "__unassigned__") : (task.client_id ?? "__no_client__");
    const list = groups.get(key) ?? [];
    list.push(task);
    groups.set(key, list);
  }

  const groupEntries = Array.from(groups.entries()).sort(([a], [b]) => {
    const labelA =
      groupBy === "assignee"
        ? memberName(a === "__unassigned__" ? null : a)
        : clientName(a === "__no_client__" ? null : a);
    const labelB =
      groupBy === "assignee"
        ? memberName(b === "__unassigned__" ? null : b)
        : clientName(b === "__no_client__" ? null : b);
    return labelA.localeCompare(labelB);
  });

  const dayKey = (task: TaskRow) => {
    const daySource = task.scheduled_for ?? task.recurrence_date ?? task.due_at;
    return wallISOToDateInput(daySource) || "__unscheduled__";
  };
  const dayLabel = (key: string) => {
    if (key === "__unscheduled__") return "Sem data";
    const [year, month, day] = key.split("-").map(Number);
    return new Date(year, month - 1, day).toLocaleDateString("pt-PT", {
      weekday: "short",
      day: "2-digit",
      month: "2-digit",
    });
  };

  return (
    <div className="space-y-4">
      {groupEntries.map(([key, groupTasks]) => {
        const title =
          groupBy === "assignee"
            ? memberName(key === "__unassigned__" ? null : key)
            : clientName(key === "__no_client__" ? null : key);
        const byDay = new Map<string, TaskRow[]>();
        for (const task of groupTasks) {
          const keyForDay = dayKey(task);
          const list = byDay.get(keyForDay) ?? [];
          list.push(task);
          byDay.set(keyForDay, list);
        }
        const dayEntries = Array.from(byDay.entries()).sort(([a], [b]) => {
          if (a === "__unscheduled__") return 1;
          if (b === "__unscheduled__") return -1;
          return a.localeCompare(b);
        });

        return (
          <section key={key} className="rounded-2xl border border-border bg-card">
            <div className="flex items-center gap-3 border-b border-border px-5 py-4">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary-ink">
                {groupBy === "assignee" ? <Users className="h-4 w-4" /> : <Building2 className="h-4 w-4" />}
              </span>
              <div>
                <h2 className="font-display text-base font-semibold">{title}</h2>
                <p className="text-xs text-muted-foreground">
                  {groupTasks.length} {groupTasks.length === 1 ? "tarefa" : "tarefas"}
                </p>
              </div>
            </div>
            <div className="grid gap-3 p-4 md:grid-cols-2 xl:grid-cols-3">
              {dayEntries.map(([day, dayTasks]) => (
                <div key={day} className="min-h-32 rounded-lg border border-border bg-background">
                  <div className="flex items-center justify-between border-b border-border px-3 py-2">
                    <div className="flex items-center gap-2 text-sm font-medium">
                      <CalendarDays className="h-4 w-4 text-muted-foreground" />
                      {dayLabel(day)}
                    </div>
                    <span className="text-xs text-muted-foreground">{dayTasks.length}</span>
                  </div>
                  <ul className="divide-y divide-border">
                    {dayTasks
                      .slice()
                      .sort((a, b) =>
                        (a.scheduled_for ?? a.recurrence_date ?? a.due_at ?? "").localeCompare(
                          b.scheduled_for ?? b.recurrence_date ?? b.due_at ?? "",
                        ),
                      )
                      .map((task) => (
                        <CalendarTaskCard
                          key={task.id}
                          task={task}
                          members={members}
                          clients={clients}
                          groupBy={groupBy}
                          {...handlers}
                        />
                      ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

/** Nome do cliente: prefixo curto pequeno + morada/nome em destaque, a quebrar entre palavras. */
export function TaskCardHeading({ name }: { name: string }) {
  const { prefix, main } = splitClientHeading(name);
  return (
    <div className="leading-snug" title={name} data-testid="task-card-heading">
      {prefix && (
        <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
          {prefix}
        </div>
      )}
      <div className="hyphens-auto text-sm font-semibold [overflow-wrap:anywhere] [word-break:normal]">
        {main}
      </div>
    </div>
  );
}

export function CalendarTaskCard({
  task,
  members,
  clients,
  groupBy,
  userId,
  isManager,
  onEdit,
  onEditSeries,
  onReassign,
  onDelete,
  onTransition,
  transitionPending,
  refusalsByTask,
  memberNames,
  groupMemberNames,
  selectedTaskIds,
  onToggleTaskSelection,
  onNoStartReason,
  taskPunches,
  completionNotes,
}: RowHandlers & {
  task: TaskRow;
  members: { id: string; full_name: string | null }[];
  clients: ClientOption[];
  groupBy: "assignee" | "client" | "all";
}) {
  const late = isVisuallyLate(task);
  const operationalStatus = resolveOperationalStatus(task);
  const actions = availableActions(task, { userId, isManager });
  const start = formatWallTime(task.scheduled_for);
  const end = formatWallTime(task.scheduled_end);
  const dateOnly =
    !task.scheduled_for && (task.recurrence_date || task.due_at)
      ? formatWallDate(task.recurrence_date ?? task.due_at)
      : "";
  const memberName = taskMemberName(members, task.assigned_to);
  const taskPunch = taskPunches.get(task.id);
  const lateStartMinutes = startedLateMinutes(task, taskPunch?.started_at);
  const completionNote = completionNotes.get(task.id);
  const refusalHistory = refusalsByTask.get(task.id) ?? [];
  const refusal = currentTaskRefusal(task, refusalHistory);
  const cancellation = currentTaskCancellation(task);

  const [actionsOpen, setActionsOpen] = useState(false);
  const overlaps = useTaskOverlaps(task.id);

  return (
    <RecordHistoryMenu entityType="task" entityId={task.id} related={[{ type: "recurrence", id: task.recurrence_id }]} title={task.title}>
    <li
      data-task-id={task.id}
      data-overlap={overlaps.length > 0 ? "true" : undefined}
      className={
        overlaps.length > 0
          ? "space-y-2 border-l-4 border-red-500 bg-red-50 px-3 py-3 dark:bg-red-950/30"
          : "space-y-2 px-3 py-3"
      }
      title={overlaps.length > 0 ? overlapTitle(overlaps).trim() : undefined}
      draggable={isManager}
      onDragStart={(event) => {
        if (!isManager) return;
        event.dataTransfer.setData("text/task-id", task.id);
      }}
    >
      {/* 22/11/2026 (tablet): seleção e lápis numa linha própria; o nome ocupa a largura toda. */}
      <div className="space-y-1">
        {isManager && (
          <div className="flex items-center justify-between" data-testid="task-card-toolbar">
            {onToggleTaskSelection ? (
              <input
                type="checkbox"
                aria-label={`Selecionar tarefa ${task.title}`}
                checked={selectedTaskIds?.has(task.id) ?? false}
                onChange={() => onToggleTaskSelection(task.id)}
                className="h-4 w-4 accent-primary"
              />
            ) : (
              <span />
            )}
            <span className="ml-auto" />
            <button
              type="button"
              data-testid="task-touch-drag-handle"
              aria-label={tr("Arrastar para outro dia ou pessoa")}
              title={tr("Arrastar para outro dia ou pessoa")}
              className="mr-1 inline-flex h-7 w-7 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
              onPointerDown={(event) => startTouchTaskDrag(event, task.id, taskHeading(task))}
            >
              <GripVertical className="h-4 w-4" />
            </button>
            <Button
              size="sm"
              variant="ghost"
              className="h-7 w-7 shrink-0 p-0"
              title={actionsOpen ? tr("Ocultar ações") : tr("Editar e mais ações")}
              aria-expanded={actionsOpen}
              onClick={() => setActionsOpen((open) => !open)}
            >
              <Pencil className="h-3 w-3" />
            </Button>
          </div>
        )}
        <div>
          <div className="min-w-0">
            <TaskCardHeading name={taskHeading(task)} />
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
              {start || end ? (
                <span className="font-mono">
                  {start || "--:--"} → {end || "--:--"}
                </span>
              ) : dateOnly ? (
                <span>{dateOnly} {tr("· Sem horario definido")}</span>
              ) : (
                <span className="italic">{tr("Sem horário definido")}</span>
              )}
              <ScheduleNameBadge name={task.schedule_name} />
              {taskPunch && <PauseSummary entry={taskPunch} />}
              <span
                className={`inline-flex items-center rounded-full px-1.5 py-px text-[9px] font-medium ${operationalStatus === "atrasada" ? "bg-destructive/15 text-destructive" : STATUS_TONE[operationalStatus]}`}
              >
                {operationalStatus === "atrasada" ? tr("Atrasada") : tr(STATUS_LABELS[operationalStatus])}
              </span>
            </div>
            {/* Gestor: endereço e instruções ficam no lápis (área de ações); funcionário vê sempre. */}
            {!isManager && <TaskClientDetails task={task} />}
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-1">
        {lateStartMinutes != null ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-destructive">
            <Clock className="h-3 w-3" /> {tr("Início com atraso ·")} {formatStartedLateMinutes(lateStartMinutes)}
          </span>
        ) : late && operationalStatus !== "atrasada" ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-destructive">
            <Clock className="h-3 w-3" /> atrasado
          </span>
        ) : null}
        {task.task_group_id && (
          <span
            className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground"
            title={tr("Tarefa criada em equipe: cada responsável tem a sua própria tarefa, com ponto e conclusão independentes.")}
          >
            <Users className="h-3 w-3" />
            <span className="truncate">{groupMemberNames?.get(task.task_group_id) ?? tr("Em equipe")}</span>
          </span>
        )}
        {task.recurrence_id && (
          <span
            className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground"
            title={AUTO_RECURRENCE_BADGE_TITLE}
          >
            <Repeat className="h-3 w-3" /> {AUTO_RECURRENCE_BADGE_LABEL}
          </span>
        )}
      </div>
      {task.description && (
        // SUP-307: anotação da tarefa (gestores e funcionário veem).
        <div
          className="flex items-start gap-1.5 rounded-md border border-warning/40 bg-warning/10 px-2 py-1.5 text-[11px]"
          data-testid="task-note"
        >
          <StickyNote className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
          <span className="whitespace-pre-wrap break-words">{task.description}</span>
        </div>
      )}
      <ManagerNoteBadge taskId={task.id} />
      {refusal && (
        <div className="space-y-0.5 rounded-md border border-destructive/40 bg-destructive/10 px-2 py-1.5 text-[11px]">
          <div className="font-semibold uppercase tracking-wide text-destructive">
            {tr("Recusada ·")} {memberNames.get(refusal.employeeId) ?? memberName}
          </div>
          <div className="whitespace-pre-wrap break-words">{tr("Motivo:")} {refusal.reason ?? tr("Motivo não registrado")}</div>
          {refusal.refusedAt && (
            <div className="text-muted-foreground">{tr("Recusada em:")} {formatLocalTime(refusal.refusedAt)}</div>
          )}
          {refusal.requestedDate && (
            <div>
              {tr("Nova data:")} {formatWallDate(refusal.requestedDate)}
              {refusal.requestedTime ? ` · ${refusal.requestedTime}` : ""}
            </div>
          )}
          {refusal.needsReassignment != null && <div>{tr("Reatribuição:")} {refusal.needsReassignment ? tr("Sim") : tr("Não")}</div>}
          {(refusal.suggestedEmployeeName || refusal.suggestedEmployeeId) && (
            <div>
              {tr("Sugestão (informativa):")}{" "}
              {refusal.suggestedEmployeeName ??
                (refusal.suggestedEmployeeId
                  ? (memberNames.get(refusal.suggestedEmployeeId) ?? tr("Sem responsável"))
                  : tr("Sem responsável"))}
            </div>
          )}
        </div>
      )}
      {cancellation && (
        <div className="space-y-0.5 rounded-md border border-destructive/40 bg-destructive/10 px-2 py-1.5 text-[11px]">
          <div className="font-semibold uppercase tracking-wide text-destructive">
            {cancellation.byEmployee ? tr("Cancelada pelo funcionário") : tr("Tarefa cancelada")}
          </div>
          <div className="whitespace-pre-wrap break-words">
            {tr("Motivo:")} {cancellation.reason ?? tr("Motivo não registrado")}
          </div>
          {cancellation.cancelledAt && (
            <div className="text-muted-foreground">{tr("Cancelada em:")} {formatLocalTime(cancellation.cancelledAt)}</div>
          )}
          {cancellation.requestedDate && (
            <div>
              {tr("Nova data:")} {formatWallDate(cancellation.requestedDate)}
              {cancellation.requestedTime ? ` · ${cancellation.requestedTime}` : ""}
            </div>
          )}
          {cancellation.needsReassignment != null && (
            <div>{tr("Reatribuição:")} {cancellation.needsReassignment ? tr("Sim") : tr("Não")}</div>
          )}
          {(cancellation.suggestedEmployeeName || cancellation.suggestedEmployeeId) && (
            <div>
              {tr("Sugestão (informativa):")}{" "}
              {cancellation.suggestedEmployeeName ??
                (cancellation.suggestedEmployeeId
                  ? (memberNames.get(cancellation.suggestedEmployeeId) ?? tr("Sem responsável"))
                  : tr("Sem responsável"))}
            </div>
          )}
        </div>
      )}
      {completionNote && (
        <CompletionNoteBlock
          note={completionNote}
          memberNames={memberNames}
          assignedTo={task.assigned_to}
          completedAt={task.completed_at}
          compact
        />
      )}
      <TaskRefusalHistory records={refusalHistory} memberNames={memberNames} compact />

      {isManager && actionsOpen && <TaskClientDetails task={task} />}
      {(isManager
        ? actionsOpen
        : actions.length > 0 ||
          (onNoStartReason && (task.status === "pendente" || task.status === "autorizado") && late)) && (
        <div className="flex flex-wrap justify-end gap-1">
          {isManager && (
            <>
              <Button size="sm" variant="outline" title={tr("Editar tarefa")} onClick={() => onEdit(task)}>
                <Pencil className="h-3 w-3" />
                <span className="ml-1">{tr("Editar")}</span>
              </Button>
              {task.recurrence_id && (
                <Button size="sm" variant="ghost" title={tr("Editar série")} onClick={() => onEditSeries(task)}>
                  <Repeat className="h-3 w-3" />
                </Button>
              )}
              <Button size="sm" variant="ghost" title={tr("Reatribuir")} onClick={() => onReassign(task)}>
                <UserCog className="h-3 w-3" />
              </Button>
              <Button
                size="sm"
                variant="ghost"
                title={tr("Excluir tarefa")}
                className="text-destructive hover:text-destructive"
                onClick={() => onDelete(task)}
              >
                <Trash2 className="h-3 w-3" />
              </Button>
            </>
          )}
          {onNoStartReason && (task.status === "pendente" || task.status === "autorizado") && late && (
            <Button
              size="sm"
              variant="ghost"
              title={tr("Registar motivo de não ter iniciado")}
              onClick={() => onNoStartReason(task)}
            >
              <FileText className="h-3 w-3" />
              <span className="ml-1 hidden sm:inline">{tr("Motivo")}</span>
            </Button>
          )}
          {actions.map((action) => (
            <ActionButton
              key={action}
              action={action}
              disabled={transitionPending}
              onClick={() => onTransition(task, action)}
            />
          ))}
        </div>
      )}
    </li>
    </RecordHistoryMenu>
  );
}
