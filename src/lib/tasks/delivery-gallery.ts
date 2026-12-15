/**
 * OmniBiz · Relatórios de entrega — galeria da gestão (15/12/2026).
 *
 * Junta as tarefas do período com os relatórios de entrega e agrupa por
 * cliente. Funções puras (sem Supabase) para poderem ser testadas.
 *
 * Regras:
 *  - O dia de uma tarefa é COALESCE(recurrence_date, data UTC de scheduled_for),
 *    igual ao banco.
 *  - Numa tarefa de equipa cada funcionário tem a sua linha (mesmo
 *    task_group_id). "Colegas" = as outras linhas do mesmo grupo e do mesmo dia.
 *  - "Por fazer" = tarefa concluída que exige relatório e em que NINGUÉM da
 *    equipa (mesmo grupo, mesmo dia) enviou relatório. Aparece uma vez por
 *    equipa, não uma vez por funcionário.
 */
import { deliveryReportRequired, type DeliveryReport } from "@/lib/tasks/delivery-report";

export type GalleryTask = {
  id: string;
  title: string | null;
  status: string;
  scheduled_for: string | null;
  recurrence_date: string | null;
  completed_at: string | null;
  assigned_to: string | null;
  task_group_id: string | null;
  client_id: string | null;
  delivery_report_required?: boolean | null;
  client?: { id?: string; name: string | null; delivery_report_required?: boolean | null } | null;
};

export type GalleryState = "enviado" | "rascunho" | "por_fazer";

export type GalleryEntry = {
  /** id do relatório, ou "pending:<task_id>" para os que faltam. */
  key: string;
  state: GalleryState;
  day: string;
  clientId: string;
  clientName: string;
  /** Tarefa do relatório (ou a primeira da equipa, se estiver por fazer). */
  task: GalleryTask;
  /** Quem fez o relatório (dono da tarefa) ou, por fazer, toda a equipa. */
  employeeId: string | null;
  colleagueIds: string[];
  report: DeliveryReport | null;
};

export type GalleryGroup = { clientId: string; clientName: string; entries: GalleryEntry[] };

export const NO_CLIENT = "__sem_cliente__";

export function taskDay(t: Pick<GalleryTask, "recurrence_date" | "scheduled_for">): string | null {
  if (t.recurrence_date) return t.recurrence_date.slice(0, 10);
  if (t.scheduled_for) return new Date(t.scheduled_for).toISOString().slice(0, 10);
  return null;
}

/** Primeiro e último dia (yyyy-mm-dd) de um mês (1–12). */
export function monthRange(year: number, month: number): { from: string; to: string } {
  const pad = (n: number) => String(n).padStart(2, "0");
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return { from: `${year}-${pad(month)}-01`, to: `${year}-${pad(month)}-${pad(last)}` };
}

const teamKey = (t: GalleryTask, day: string) => (t.task_group_id ? `g:${t.task_group_id}:${day}` : `t:${t.id}`);

const ACTIVE = (s: string) => s !== "cancelado";

export function buildGallery(args: {
  tasks: GalleryTask[];
  reports: DeliveryReport[];
  from: string;
  to: string;
}): GalleryEntry[] {
  const { tasks, reports, from, to } = args;
  const reportByTask = new Map(reports.map((r) => [r.task_id, r]));

  // Equipas do período (só tarefas não canceladas).
  const teams = new Map<string, GalleryTask[]>();
  for (const t of tasks) {
    const day = taskDay(t);
    if (!day || day < from || day > to || !ACTIVE(t.status)) continue;
    const k = teamKey(t, day);
    const list = teams.get(k) ?? [];
    list.push(t);
    teams.set(k, list);
  }

  const out: GalleryEntry[] = [];
  for (const members of teams.values()) {
    const day = taskDay(members[0])!;
    const people = (ids: (string | null)[]) => Array.from(new Set(ids.filter((x): x is string => !!x)));
    let anySent = false;

    for (const t of members) {
      const r = reportByTask.get(t.id);
      if (!r) continue;
      if (r.status === "enviado") anySent = true;
      out.push({
        key: r.id,
        state: r.status === "enviado" ? "enviado" : "rascunho",
        day,
        clientId: t.client_id ?? NO_CLIENT,
        clientName: t.client?.name?.trim() || t.title?.trim() || "—",
        task: t,
        employeeId: t.assigned_to,
        colleagueIds: people(members.filter((m) => m.id !== t.id).map((m) => m.assigned_to)),
        report: r,
      });
    }

    if (anySent) continue;
    const done = members.filter((m) => m.status === "concluido");
    const needs = done.filter((m) => deliveryReportRequired(m, m.client));
    if (needs.length === 0) continue;
    // Já há rascunho de alguém: o rascunho mostra o estado; não duplicar.
    if (members.some((m) => reportByTask.has(m.id))) continue;
    const first = needs[0];
    out.push({
      key: `pending:${first.id}`,
      state: "por_fazer",
      day,
      clientId: first.client_id ?? NO_CLIENT,
      clientName: first.client?.name?.trim() || first.title?.trim() || "—",
      task: first,
      employeeId: null,
      colleagueIds: people(members.map((m) => m.assigned_to)),
      report: null,
    });
  }
  return out;
}

export function filterGallery(
  entries: GalleryEntry[],
  f: { clientId?: string; employeeId?: string; state?: GalleryState | "all" },
): GalleryEntry[] {
  return entries.filter((e) => {
    if (f.clientId && f.clientId !== "all" && e.clientId !== f.clientId) return false;
    if (f.state && f.state !== "all" && e.state !== f.state) return false;
    if (f.employeeId && f.employeeId !== "all") {
      if (e.employeeId !== f.employeeId && !e.colleagueIds.includes(f.employeeId)) return false;
    }
    return true;
  });
}

const STATE_ORDER: Record<GalleryState, number> = { por_fazer: 0, rascunho: 1, enviado: 2 };

/** Por cliente (A→Z); dentro do cliente, o mais recente primeiro e "por fazer" antes. */
export function groupGalleryByClient(entries: GalleryEntry[]): GalleryGroup[] {
  const map = new Map<string, GalleryGroup>();
  for (const e of entries) {
    const g = map.get(e.clientId) ?? { clientId: e.clientId, clientName: e.clientName, entries: [] };
    g.entries.push(e);
    map.set(e.clientId, g);
  }
  const groups = Array.from(map.values());
  for (const g of groups) {
    g.entries.sort((a, b) =>
      a.day !== b.day ? (a.day < b.day ? 1 : -1) : STATE_ORDER[a.state] - STATE_ORDER[b.state],
    );
  }
  return groups.sort((a, b) => a.clientName.localeCompare(b.clientName, "pt", { sensitivity: "base" }));
}

export function galleryCounts(entries: GalleryEntry[]): Record<GalleryState, number> {
  const c: Record<GalleryState, number> = { enviado: 0, rascunho: 0, por_fazer: 0 };
  for (const e of entries) c[e.state] += 1;
  return c;
}

/** Até `max` fotos de antes e de depois para as miniaturas. */
export function thumbnailPaths(report: DeliveryReport | null, max = 2): { before: string[]; after: string[] } {
  if (!report) return { before: [], after: [] };
  return {
    before: (report.before_paths ?? []).slice(0, max),
    after: (report.after_paths ?? []).slice(0, max),
  };
}
