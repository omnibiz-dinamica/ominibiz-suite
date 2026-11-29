/**
 * 29/11/2026 — Replicar tarefas selecionadas.
 * O gestor seleciona tarefas na lista, escolhe a data de destino (as tarefas
 * mantêm a distância em dias entre si: uma semana copiada para a semana
 * seguinte continua segunda, terça…), pode mudar o horário de cada uma e
 * pode transformar a cópia numa recorrência (diária, semanal, quinzenal,
 * mensal). A tarefa original nunca é alterada.
 *
 * Anti-duplicação:
 *  - cópia única: não cria se já existir tarefa ativa do mesmo funcionário,
 *    cliente, dia e hora de início (conta como "já existia");
 *  - recorrência: o banco recusa série ativa equivalente
 *    (RECURRENCE_DUPLICATE_ACTIVE) e a geração é idempotente (série + data).
 */
import { supabase } from "@/integrations/supabase/client";
import type { TaskRow } from "@/lib/tasks";
import type { ScheduleProposal } from "@/lib/tasks/schedule-conflicts";

export type ReplicateSource = Pick<
  TaskRow,
  | "id"
  | "title"
  | "description"
  | "assigned_to"
  | "client_id"
  | "priority"
  | "scheduled_for"
  | "scheduled_end"
  | "absence_grace_minutes"
  | "punch_mode_override"
  | "schedule_name"
  | "task_group_id"
  | "recurrence_date"
>;

export type ReplicateItem = {
  source: ReplicateSource;
  /** Dia de destino YYYY-MM-DD. */
  date: string;
  /** HH:MM ou "" (sem horário). */
  startTime: string;
  endTime: string;
};

export type ReplicateFrequency = "none" | "daily" | "weekly" | "biweekly" | "monthly";

export type ReplicateOptions = {
  frequency: ReplicateFrequency;
  /** Fim da série (YYYY-MM-DD) ou null = sem fim (gera 12 meses). */
  endDate: string | null;
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

const dayMs = 86_400_000;
const toDayNumber = (date: string) => Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10)) / dayMs;
const fromDayNumber = (n: number) => new Date(n * dayMs).toISOString().slice(0, 10);

/** Dia da tarefa original (série: recurrence_date; senão o dia do início em wall-clock). */
export function sourceDate(task: ReplicateSource): string | null {
  if (task.recurrence_date && DATE_RE.test(task.recurrence_date)) return task.recurrence_date;
  return task.scheduled_for ? task.scheduled_for.slice(0, 10) : null;
}

/** Hora HH:MM de um ISO wall-clock (o "Z" é a hora local gravada). */
export function wallTime(iso: string | null | undefined): string {
  return iso && iso.length >= 16 ? iso.slice(11, 16) : "";
}

export function addDays(date: string, days: number): string {
  return fromDayNumber(toDayNumber(date) + days);
}

/** 0 = domingo … 6 = sábado (mesma regra do banco: EXTRACT(DOW)). */
export function weekdayOf(date: string): number {
  return new Date(toDayNumber(date) * dayMs).getUTCDay();
}

/**
 * Itens iniciais: a tarefa mais cedo vai para `targetStart` e as outras
 * mantêm a distância em dias. Horários iguais aos originais.
 */
export function defaultItems(sources: ReplicateSource[], targetStart: string): ReplicateItem[] {
  const dated = sources
    .map((source) => ({ source, day: sourceDate(source) }))
    .filter((x): x is { source: ReplicateSource; day: string } => !!x.day)
    .sort((a, b) => (a.day + wallTime(a.source.scheduled_for)).localeCompare(b.day + wallTime(b.source.scheduled_for)));
  if (dated.length === 0) return [];
  const offset = DATE_RE.test(targetStart) ? toDayNumber(targetStart) - toDayNumber(dated[0].day) : 0;
  return dated.map(({ source, day }) => ({
    source,
    date: addDays(day, offset),
    startTime: wallTime(source.scheduled_for),
    endTime: wallTime(source.scheduled_end),
  }));
}

/** Mesmo deslocamento para todos (o gestor mudou a data de destino). */
export function shiftItemsTo(items: ReplicateItem[], targetStart: string): ReplicateItem[] {
  if (items.length === 0 || !DATE_RE.test(targetStart)) return items;
  const first = items.reduce((min, it) => (it.date < min ? it.date : min), items[0].date);
  const offset = toDayNumber(targetStart) - toDayNumber(first);
  return items.map((it) => ({ ...it, date: addDays(it.date, offset) }));
}

/** Início/fim wall-clock; fim ≤ início passa a meia-noite (dia seguinte). */
export function itemTimes(item: ReplicateItem): { scheduled_for: string | null; scheduled_end: string | null; due_at: string } {
  if (!item.startTime) {
    return { scheduled_for: null, scheduled_end: null, due_at: `${item.date}T23:59:59.000Z` };
  }
  const start = `${item.date}T${item.startTime}:00.000Z`;
  if (!item.endTime) return { scheduled_for: start, scheduled_end: null, due_at: `${item.date}T23:59:59.000Z` };
  const endDate = item.endTime <= item.startTime ? addDays(item.date, 1) : item.date;
  const end = `${endDate}T${item.endTime}:00.000Z`;
  return { scheduled_for: start, scheduled_end: end, due_at: end };
}

/** Duração diária do turno em minutos (com passagem da meia-noite). */
export function shiftMinutes(item: ReplicateItem): number {
  if (!item.startTime || !item.endTime) return 0;
  const [sh, sm] = item.startTime.split(":").map(Number);
  const [eh, em] = item.endTime.split(":").map(Number);
  let mins = eh * 60 + em - (sh * 60 + sm);
  if (mins <= 0) mins += 24 * 60;
  return mins;
}

export function validateReplicate(items: ReplicateItem[], options: ReplicateOptions): string[] {
  const errors: string[] = [];
  if (items.length === 0) errors.push("Nenhuma tarefa para replicar.");
  items.forEach((it, i) => {
    const n = `${i + 1}. ${it.source.title}`;
    if (!it.source.assigned_to) errors.push(`${n}: sem funcionário.`);
    if (!DATE_RE.test(it.date)) errors.push(`${n}: data inválida.`);
    if (it.startTime && !TIME_RE.test(it.startTime)) errors.push(`${n}: hora de início inválida.`);
    if (it.endTime && !TIME_RE.test(it.endTime)) errors.push(`${n}: hora de fim inválida.`);
    if (it.endTime && !it.startTime) errors.push(`${n}: hora de fim sem hora de início.`);
    if (it.startTime && it.endTime && it.startTime === it.endTime) errors.push(`${n}: início e fim iguais.`);
  });
  if (options.frequency !== "none" && options.endDate) {
    if (!DATE_RE.test(options.endDate)) errors.push("Data de fim da recorrência inválida.");
    else if (items.some((it) => it.date > (options.endDate as string)))
      errors.push("A data de fim da recorrência é anterior a uma das tarefas.");
  }
  return errors;
}

/**
 * Tarefas da mesma equipa (task_group_id) continuam juntas na cópia, com um
 * grupo novo; só faz sentido quando 2+ do mesmo grupo foram selecionadas.
 */
export function newGroupIds(items: ReplicateItem[], uuid: () => string): Map<string, string> {
  const count = new Map<string, number>();
  for (const it of items) {
    const g = it.source.task_group_id;
    if (g) count.set(`${g}|${it.date}`, (count.get(`${g}|${it.date}`) ?? 0) + 1);
  }
  const map = new Map<string, string>();
  for (const [key, n] of count) if (n > 1) map.set(key, uuid());
  return map;
}

const groupFor = (it: ReplicateItem, groups: Map<string, string>) =>
  it.source.task_group_id ? (groups.get(`${it.source.task_group_id}|${it.date}`) ?? null) : null;

export function buildTaskInsert(
  it: ReplicateItem,
  ctx: { companyId: string; userId: string },
  groups: Map<string, string>,
) {
  return {
    company_id: ctx.companyId,
    created_by: ctx.userId,
    title: it.source.title,
    description: it.source.description,
    assigned_to: it.source.assigned_to,
    client_id: it.source.client_id,
    priority: it.source.priority,
    absence_grace_minutes: it.source.absence_grace_minutes,
    punch_mode_override: it.source.punch_mode_override ?? null,
    schedule_name: it.source.schedule_name ?? null,
    recurrence_date: it.date,
    task_group_id: groupFor(it, groups),
    ...itemTimes(it),
  };
}

export function buildRecurrenceInsert(
  it: ReplicateItem,
  options: ReplicateOptions,
  ctx: { companyId: string; userId: string },
  groups: Map<string, string>,
) {
  const freq = options.frequency;
  const day = Number(it.date.slice(8, 10));
  return {
    company_id: ctx.companyId,
    created_by: ctx.userId,
    title: it.source.title,
    description: it.source.description,
    assigned_to: it.source.assigned_to,
    client_id: it.source.client_id,
    priority: it.source.priority,
    absence_grace_minutes: it.source.absence_grace_minutes,
    punch_mode_override: it.source.punch_mode_override ?? null,
    frequency: freq === "biweekly" ? "weekly" : freq,
    interval_weeks: freq === "biweekly" ? 2 : 1,
    weekdays: freq === "weekly" || freq === "biweekly" ? [weekdayOf(it.date)] : [],
    monthly_rule: freq === "monthly" ? { day_of_month: day } : {},
    start_date: it.date,
    end_date: options.endDate || null,
    selected_dates: [],
    scheduled_time: it.startTime ? `${it.startTime}:00` : null,
    duration_minutes: shiftMinutes(it),
    schedule_rules: [],
    schedule_name: it.source.schedule_name ?? null,
    task_group_id: groupFor(it, groups),
  };
}

/** Propostas para a verificação de sobreposição (1ª ocorrência de cada cópia). */
export function conflictProposals(items: ReplicateItem[]): ScheduleProposal[] {
  return items.flatMap((it) => {
    const t = itemTimes(it);
    return it.source.assigned_to && t.scheduled_for && t.scheduled_end
      ? [{ assignee_id: it.source.assigned_to, start_at: t.scheduled_for, end_at: t.scheduled_end }]
      : [];
  });
}

/** Chave da tarefa igual: funcionário + cliente + dia + hora de início. */
export function duplicateKey(t: {
  assigned_to: string | null;
  client_id: string | null;
  recurrence_date?: string | null;
  scheduled_for: string | null;
}): string {
  const day = t.recurrence_date ?? (t.scheduled_for ? t.scheduled_for.slice(0, 10) : "");
  return [t.assigned_to ?? "", t.client_id ?? "", day, wallTime(t.scheduled_for)].join("|");
}

export type ReplicateResult = {
  created: number;
  skippedDuplicates: number;
  seriesCreated: number;
  seriesExisting: number;
  generated: number;
  failures: string[];
  taskIds: string[];
  recurrenceIds: string[];
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

export async function applyReplicate(
  items: ReplicateItem[],
  options: ReplicateOptions,
  ctx: { companyId: string; userId: string },
): Promise<ReplicateResult> {
  const result: ReplicateResult = {
    created: 0,
    skippedDuplicates: 0,
    seriesCreated: 0,
    seriesExisting: 0,
    generated: 0,
    failures: [],
    taskIds: [],
    recurrenceIds: [],
  };
  const groups = newGroupIds(items, () => crypto.randomUUID());

  if (options.frequency === "none") {
    // Tarefas iguais já existentes nos dias de destino → não duplica.
    const assignees = [...new Set(items.map((it) => it.source.assigned_to).filter(Boolean))] as string[];
    const days = items.map((it) => it.date).sort();
    const { data: existing, error: exErr } = await db
      .from("tasks")
      .select("assigned_to, client_id, recurrence_date, scheduled_for")
      .eq("company_id", ctx.companyId)
      .in("assigned_to", assignees)
      .is("deleted_at", null)
      .gte("scheduled_for", `${days[0]}T00:00:00.000Z`)
      .lte("scheduled_for", `${days[days.length - 1]}T23:59:59.999Z`);
    if (exErr) throw new Error(exErr.message);
    const taken = new Set(((existing ?? []) as Parameters<typeof duplicateKey>[0][]).map(duplicateKey));
    const rows = [];
    for (const it of items) {
      const row = buildTaskInsert(it, ctx, groups);
      const key = duplicateKey(row);
      if (row.scheduled_for && taken.has(key)) {
        result.skippedDuplicates++;
        continue;
      }
      taken.add(key);
      rows.push(row);
    }
    if (rows.length > 0) {
      const { data, error } = await db.from("tasks").insert(rows).select("id");
      if (error) throw new Error(error.message);
      for (const r of (data ?? []) as { id: string }[]) result.taskIds.push(r.id);
      result.created = result.taskIds.length;
    }
    return result;
  }

  for (const it of items) {
    const ins = await db.from("task_recurrences").insert(buildRecurrenceInsert(it, options, ctx, groups)).select("id");
    if (ins.error) {
      const msg = String(ins.error.message ?? "");
      if (msg.includes("RECURRENCE_DUPLICATE_ACTIVE")) {
        result.seriesExisting++;
        const existingId = msg.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i)?.[0];
        if (existingId && !result.recurrenceIds.includes(existingId)) result.recurrenceIds.push(existingId);
        continue;
      }
      result.failures.push(`${it.source.title}: ${msg}`);
      continue;
    }
    result.seriesCreated++;
    for (const r of (ins.data ?? []) as { id: string }[]) result.recurrenceIds.push(r.id);
  }
  // Geração por série (idempotente: série + data é único), janela de 12 meses.
  for (const recurrenceId of result.recurrenceIds) {
    const { data, error } = await db.rpc("recurrence_materialize", {
      _days_ahead: 365,
      _company_id: ctx.companyId,
      _recurrence_id: recurrenceId,
    });
    if (error) result.failures.push(`Gerar ocorrências: ${error.message ?? "erro"}`);
    else result.generated += Number(data ?? 0) || 0;
  }
  return result;
}
