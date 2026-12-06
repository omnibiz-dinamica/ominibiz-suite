/**
 * 23/11/2026 — "Empurrar as seguintes".
 * Ao criar uma tarefa que se sobrepõe a outras do MESMO funcionário no MESMO dia,
 * o gestor pode passar as tarefas seguintes para depois, em cadeia, mantendo a
 * duração de cada uma (só mudam início e fim). Regras:
 *  - tarefas que começam à mesma hora ou depois da nova tarefa;
 *  - 06/12/2026: também a que começa ANTES mas ainda está a decorrer quando a nova
 *    começa (sobreposição): passa para depois da nova tarefa, em cadeia. Se já foi
 *    iniciada ou tem ponto, não mexe e fica o aviso "começa antes";
 *  - pára no primeiro intervalo livre que já absorve o atraso;
 *  - tarefas iniciadas, concluídas ou com ponto NÃO mexem (ficam como aviso);
 *  - nenhuma tarefa passa da meia-noite (fica como aviso e não mexe);
 *  - canceladas e ausentes são ignoradas;
 *  - só aquele dia: a série recorrente não muda (a ocorrência mantém o dia).
 * Horários em "wall clock" (ISO com Z = hora de parede), como no resto das tarefas.
 */
import { supabase } from "@/integrations/supabase/client";

export type PushDayTask = {
  id: string;
  label: string;
  start: string;
  end: string;
  status: string;
  hasPunch: boolean;
};

export type PushMove = {
  id: string;
  label: string;
  fromStart: string;
  fromEnd: string;
  toStart: string;
  toEnd: string;
};

export type PushBlocked = {
  id: string;
  label: string;
  start: string;
  end: string;
  reason: "started" | "past_midnight" | "starts_before";
};

export type PushPlan = { moves: PushMove[]; blocked: PushBlocked[] };

const MOVABLE = new Set(["pendente", "autorizado"]);
const IGNORED = new Set(["cancelado", "ausente"]);

const ms = (iso: string) => new Date(iso).getTime();
const iso = (t: number) => new Date(t).toISOString();

/** Fim do dia (meia-noite seguinte) em wall clock para uma data "YYYY-MM-DD". */
export function wallDayBounds(dateKey: string): { start: string; end: string } {
  const start = new Date(`${dateKey}T00:00:00.000Z`).getTime();
  return { start: iso(start), end: iso(start + 24 * 60 * 60 * 1000) };
}

export function planPushSchedule(
  newStart: string,
  newEnd: string,
  dayTasks: PushDayTask[],
  dayEnd: string,
): PushPlan {
  const moves: PushMove[] = [];
  const blocked: PushBlocked[] = [];
  const ns = ms(newStart);
  let cursor = ms(newEnd);
  const limit = ms(dayEnd);
  const relevant = dayTasks
    .filter((t) => !IGNORED.has(t.status) && t.start && t.end && ms(t.end) > ms(t.start))
    .sort((a, b) => ms(a.start) - ms(b.start) || ms(a.end) - ms(b.end));

  for (const t of relevant) {
    const s = ms(t.start);
    const e = ms(t.end);
    if (s < ns) {
      if (e <= ns) continue; // acaba antes da nova tarefa: não há conflito
      // Começa antes e sobrepõe-se: se ainda não começou de verdade, vai para depois da nova.
      if (!MOVABLE.has(t.status) || t.hasPunch) {
        blocked.push({ id: t.id, label: t.label, start: t.start, end: t.end, reason: "starts_before" });
        continue;
      }
    } else if (s >= cursor) break; // intervalo livre: o resto do dia fica igual
    if (!MOVABLE.has(t.status) || t.hasPunch) {
      blocked.push({ id: t.id, label: t.label, start: t.start, end: t.end, reason: "started" });
      cursor = Math.max(cursor, e);
      continue;
    }
    const toStart = cursor;
    const toEnd = cursor + (e - s);
    if (toEnd > limit) {
      blocked.push({ id: t.id, label: t.label, start: t.start, end: t.end, reason: "past_midnight" });
      continue;
    }
    moves.push({ id: t.id, label: t.label, fromStart: t.start, fromEnd: t.end, toStart: iso(toStart), toEnd: iso(toEnd) });
    cursor = toEnd;
  }
  return { moves, blocked };
}

type TaskQueryRow = {
  id: string;
  title: string | null;
  status: string;
  scheduled_for: string | null;
  scheduled_end: string | null;
  recurrence_id?: string | null;
  clients?: { name: string | null } | null;
};

/** Tarefas do funcionário no dia (wall clock), com indicação de ponto registado. */
export async function fetchPushDayTasks(
  companyId: string,
  assigneeId: string,
  dateKey: string,
  /** 30/11/2026: ao editar uma série, as ocorrências dela própria não são "seguintes". */
  excludeRecurrenceId?: string | null,
): Promise<PushDayTask[]> {
  const { start, end } = wallDayBounds(dateKey);
  const { data, error } = await supabase
    .from("tasks")
    .select("id, title, status, scheduled_for, scheduled_end, recurrence_id, clients(name)")
    .eq("company_id", companyId)
    .eq("assigned_to", assigneeId)
    .is("deleted_at", null)
    .gte("scheduled_for", start)
    .lt("scheduled_for", end);
  if (error) throw error;
  const rows = ((data ?? []) as unknown as TaskQueryRow[]).filter(
    (r) => r.scheduled_for && r.scheduled_end && !(excludeRecurrenceId && r.recurrence_id === excludeRecurrenceId),
  );
  const ids = rows.map((r) => r.id);
  const punched = new Set<string>();
  if (ids.length > 0) {
    const te = await supabase.from("time_entries").select("task_id").in("task_id", ids);
    if (te.error) throw te.error;
    for (const r of (te.data ?? []) as { task_id: string | null }[]) if (r.task_id) punched.add(r.task_id);
  }
  return rows.map((r) => ({
    id: r.id,
    label: r.clients?.name?.trim() || r.title?.trim() || "Tarefa",
    start: r.scheduled_for as string,
    end: r.scheduled_end as string,
    status: r.status,
    hasPunch: punched.has(r.id),
  }));
}

/** Aplica as mudanças (só início/fim/prazo). Devolve quantas foram alteradas. */
export async function applyPushMoves(companyId: string, moves: PushMove[]): Promise<number> {
  let done = 0;
  // Da última para a primeira: nunca fica uma tarefa "por cima" de outra a meio.
  for (const m of [...moves].sort((a, b) => ms(b.toStart) - ms(a.toStart))) {
    const { error } = await supabase
      .from("tasks")
      .update({ scheduled_for: m.toStart, scheduled_end: m.toEnd, due_at: m.toEnd })
      .eq("id", m.id)
      .eq("company_id", companyId)
      .in("status", ["pendente", "autorizado"]);
    if (error) throw error;
    done += 1;
  }
  return done;
}

/**
 * 24/11/2026 — primeiro horário livre do dia para uma tarefa com esta duração,
 * a partir da hora desejada (e, se não couber até à meia-noite, desde o início do dia).
 * Canceladas e ausentes não ocupam. Devolve null se não houver espaço.
 */
export function findFreeSlot(
  desiredStart: string,
  durationMinutes: number,
  dayTasks: PushDayTask[],
  dayStart: string,
  dayEnd: string,
): { start: string; end: string } | null {
  const dur = durationMinutes * 60000;
  if (!(dur > 0)) return null;
  const busy = dayTasks
    .filter((t) => !IGNORED.has(t.status) && t.start && t.end && ms(t.end) > ms(t.start))
    .map((t) => [ms(t.start), ms(t.end)] as const)
    .sort((a, b) => a[0] - b[0]);
  const limit = ms(dayEnd);
  const search = (from: number): number | null => {
    let candidate = from;
    for (const [s, e] of busy) {
      if (candidate + dur <= s) break;
      if (e > candidate) candidate = Math.max(candidate, e);
    }
    return candidate + dur <= limit ? candidate : null;
  };
  const found = search(ms(desiredStart)) ?? search(ms(dayStart));
  return found == null ? null : { start: iso(found), end: iso(found + dur) };
}

/** Tarefas do dia que se sobrepõem ao intervalo (canceladas/ausentes não contam). */
export function overlappingTasks(start: string, end: string, dayTasks: PushDayTask[]): PushDayTask[] {
  const s = ms(start);
  const e = ms(end);
  return dayTasks.filter((t) => !IGNORED.has(t.status) && ms(t.start) < e && ms(t.end) > s);
}

export type PushDayPlan = { assigneeId: string; dateKey: string; plan: PushPlan };

/**
 * 30/11/2026 — Empurrar ao editar uma recorrência: um plano por funcionário e
 * por dia com conflito. A própria tarefa (excludeTaskId) e as ocorrências da
 * própria série (excludeRecurrenceId) ficam de fora. Dias sem nada para mudar
 * e sem avisos não aparecem.
 */
export async function planPushForConflicts(
  companyId: string,
  conflicts: { assignee_id: string; proposed_start: string; proposed_end: string }[],
  opts: { excludeTaskId?: string | null; excludeRecurrenceId?: string | null } = {},
): Promise<PushDayPlan[]> {
  const byKey = new Map<string, { assigneeId: string; dateKey: string; start: string; end: string }>();
  for (const c of conflicts) {
    const dateKey = c.proposed_start.slice(0, 10);
    const key = `${c.assignee_id}|${dateKey}`;
    if (!byKey.has(key)) byKey.set(key, { assigneeId: c.assignee_id, dateKey, start: c.proposed_start, end: c.proposed_end });
  }
  const jobs = [...byKey.values()].sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  const out: PushDayPlan[] = [];
  for (let i = 0; i < jobs.length; i += 6) {
    const chunk = await Promise.all(
      jobs.slice(i, i + 6).map(async (j) => {
        const tasks = (await fetchPushDayTasks(companyId, j.assigneeId, j.dateKey, opts.excludeRecurrenceId)).filter(
          (t) => t.id !== opts.excludeTaskId,
        );
        return { assigneeId: j.assigneeId, dateKey: j.dateKey, plan: planPushSchedule(j.start, j.end, tasks, wallDayBounds(j.dateKey).end) };
      }),
    );
    out.push(...chunk.filter((d) => d.plan.moves.length > 0 || d.plan.blocked.length > 0));
  }
  return out;
}
