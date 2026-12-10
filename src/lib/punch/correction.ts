/**
 * Passo 4 (10/12/2026) — corrigir ponto batido errado (gestor).
 * Regras puras, iguais às do banco (punch_admin_move_to_task,
 * punch_admin_void_for_redo, punch_admin_restore_void). O banco volta a
 * validar tudo; aqui só servem para o ecrã avisar antes de enviar.
 */

export const PUNCH_REASON_MIN = 5;

/** Estados em que a folha do mês está FECHADA. Folha assinada continua corrigível (SUP-301). */
export const CLOSED_TIMESHEET_STATUSES = ["fechado_gestor", "disponivel_contabilidade"] as const;

export function punchReasonError(reason: string): string | null {
  const r = reason.trim();
  if (r.length < PUNCH_REASON_MIN) return `Indique o motivo (pelo menos ${PUNCH_REASON_MIN} caracteres).`;
  return null;
}

/**
 * Meses (ano, mês) a que um ponto pode pertencer em qualquer fuso: o banco
 * olha para o instante −14h e +14h em UTC. Perto da meia-noite do último dia
 * do mês devolve os dois meses (bloqueio conservador).
 */
export function punchMonths(startedAtIso: string): Array<{ year: number; month: number }> {
  const t = new Date(startedAtIso).getTime();
  const out: Array<{ year: number; month: number }> = [];
  for (const shift of [-14, 14]) {
    const d = new Date(t + shift * 3600 * 1000);
    const ym = { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1 };
    if (!out.some((o) => o.year === ym.year && o.month === ym.month)) out.push(ym);
  }
  return out;
}

export type PeriodStatusRow = { period_year: number; period_month: number; status: string };

export function isPunchPeriodClosed(startedAtIso: string, periods: PeriodStatusRow[]): boolean {
  const months = punchMonths(startedAtIso);
  return periods.some(
    (p) =>
      (CLOSED_TIMESHEET_STATUSES as readonly string[]).includes(p.status) &&
      months.some((m) => m.year === p.period_year && m.month === p.period_month),
  );
}

export type MoveCandidate = {
  id: string;
  status: string;
  assigned_to: string | null;
  deleted_at?: string | null;
  hasPunch?: boolean;
};

/** Porque é que o ponto não pode ir para esta tarefa (ou null se pode). */
export function moveTargetProblem(
  entry: { user_id: string; task_id: string | null; ended_at: string | null; voided_at?: string | null; entry_kind?: string | null },
  task: MoveCandidate,
): string | null {
  if (entry.voided_at) return "Este ponto está anulado: restaure-o antes de o mover.";
  if (entry.entry_kind && entry.entry_kind !== "work") return "Só um ponto de trabalho pode ser movido.";
  if (!entry.ended_at) return "O ponto ainda está aberto: feche-o antes de o mover.";
  if (entry.task_id === task.id) return "O ponto já está nesta tarefa.";
  if (task.deleted_at) return "A tarefa foi apagada.";
  if (task.assigned_to !== entry.user_id) return "A tarefa escolhida não é deste funcionário.";
  if (task.status === "cancelado") return "A tarefa escolhida está cancelada.";
  if (task.status === "ausente") return "A tarefa está marcada como falta: retire a falta antes de mover o ponto.";
  if (task.hasPunch) return "A tarefa escolhida já tem um ponto deste funcionário.";
  return null;
}

/** Janela de procura das tarefas candidatas: 3 dias para cada lado do ponto. */
export function moveSearchWindow(startedAtIso: string, days = 3) {
  const t = new Date(startedAtIso).getTime();
  const from = new Date(t - days * 86400000);
  const to = new Date(t + days * 86400000);
  return {
    fromIso: from.toISOString(),
    toIso: to.toISOString(),
    fromDate: from.toISOString().slice(0, 10),
    toDate: to.toISOString().slice(0, 10),
  };
}

/** Ordena as tarefas pela distância ao início do ponto (a mais provável primeiro). */
export function sortByProximity<T extends { scheduled_for?: string | null; recurrence_date?: string | null; due_at?: string | null }>(
  tasks: T[],
  startedAtIso: string,
): T[] {
  const t0 = new Date(startedAtIso).getTime();
  const at = (t: T) => {
    const s = t.scheduled_for ?? (t.recurrence_date ? `${t.recurrence_date}T12:00:00Z` : null) ?? t.due_at;
    return s ? Math.abs(new Date(s).getTime() - t0) : Number.MAX_SAFE_INTEGER;
  };
  return [...tasks].sort((a, b) => at(a) - at(b));
}
