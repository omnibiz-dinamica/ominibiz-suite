export type ScheduleProposal = {
  assignee_id: string;
  start_at: string;
  end_at: string;
};

export type TaskScheduleConflict = {
  assignee_id: string;
  assignee_name: string | null;
  conflicting_task_id: string;
  conflicting_title: string;
  conflicting_client_name: string | null;
  conflicting_start: string;
  conflicting_end: string;
  overlap_start: string;
  overlap_end: string;
  proposed_start: string;
  proposed_end: string;
};

/** Intervalos abertos nas pontas não conflitam: 10:00-12:00 + 12:00-14:00. */
export function intervalsOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string,
): boolean {
  const aStart = new Date(startA).getTime();
  const aEnd = new Date(endA).getTime();
  const bStart = new Date(startB).getTime();
  const bEnd = new Date(endB).getTime();
  if (![aStart, aEnd, bStart, bEnd].every(Number.isFinite)) return false;
  if (aStart >= aEnd || bStart >= bEnd) return false;
  return aStart < bEnd && bStart < aEnd;
}

export function overlapInterval(
  startA: string,
  endA: string,
  startB: string,
  endB: string,
): { start: string; end: string } | null {
  if (!intervalsOverlap(startA, endA, startB, endB)) return null;
  const start = Math.max(new Date(startA).getTime(), new Date(startB).getTime());
  const end = Math.min(new Date(endA).getTime(), new Date(endB).getTime());
  return { start: new Date(start).toISOString(), end: new Date(end).toISOString() };
}

/**
 * SUP-2026-000348 (10/12/2026): tarefas que ficaram sobrepostas (mesmo colaborador,
 * horários que se cruzam) para o calendário as pintar a vermelho enquanto o problema
 * existir. Ignora canceladas, ausentes, apagadas, sem colaborador ou sem hora de fim.
 * Devolve, por tarefa, as outras tarefas com que se sobrepõe.
 */
export type OverlapCandidate = {
  id: string;
  assigned_to?: string | null;
  scheduled_for?: string | null;
  scheduled_end?: string | null;
  status?: string | null;
  deleted_at?: string | null;
};

const OVERLAP_IGNORED = new Set(["cancelado", "ausente"]);

export function findOverlappingTasks<T extends OverlapCandidate>(tasks: T[]): Map<string, T[]> {
  const byAssignee = new Map<string, { t: T; s: number; e: number }[]>();
  for (const t of tasks) {
    if (!t.assigned_to || !t.scheduled_for || !t.scheduled_end || t.deleted_at) continue;
    if (t.status && OVERLAP_IGNORED.has(t.status)) continue;
    const s = new Date(t.scheduled_for).getTime();
    const e = new Date(t.scheduled_end).getTime();
    if (!Number.isFinite(s) || !Number.isFinite(e) || e <= s) continue;
    const list = byAssignee.get(t.assigned_to) ?? [];
    list.push({ t, s, e });
    byAssignee.set(t.assigned_to, list);
  }
  const out = new Map<string, T[]>();
  const add = (a: T, b: T) => {
    const list = out.get(a.id) ?? [];
    if (!list.some((x) => x.id === b.id)) list.push(b);
    out.set(a.id, list);
  };
  for (const list of byAssignee.values()) {
    list.sort((a, b) => a.s - b.s || a.e - b.e);
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length && list[j].s < list[i].e; j++) {
        if (list[j].t.id === list[i].t.id) continue;
        add(list[i].t, list[j].t);
        add(list[j].t, list[i].t);
      }
    }
  }
  return out;
}
