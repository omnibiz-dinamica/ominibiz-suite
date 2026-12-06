/**
 * OmniBiz · 06/12/2026 — SUP-2026-000351: soma dos dias de férias.
 *
 * Igual ao Excel da Sara: por colaborador, a "Soma férias" do ano e, mês a
 * mês, o nº de dias e as datas. Conta só pedidos APROVADOS. As datas guardadas
 * são inclusivas (start_date = primeiro dia sem trabalhar, end_date = último dia
 * de férias). Um período que atravessa meses ou anos é repartido pelo mês de
 * cada dia (ex.: 19/12 a 17/01 conta dezembro num ano e janeiro no seguinte).
 *
 * Modo "dias úteis" = segunda a sexta (ainda sem feriados: não há tabela de
 * feriados no sistema). Modo "dias corridos" = todos os dias do período.
 */

export type VacationPeriod = {
  user_id: string;
  start_date: string;
  end_date: string;
  status: string;
};

export type MonthCell = { days: number; ranges: string[] };

export type VacationYearRow = {
  user_id: string;
  total: number;
  taken: number; // já gozados (até hoje, inclusive)
  planned: number; // marcados, ainda por gozar
  months: MonthCell[]; // 12 posições, janeiro = 0
};

const iso = (d: Date) => d.toISOString().slice(0, 10);
const parse = (s: string) => new Date(`${s}T00:00:00Z`);
const ddmm = (s: string) => `${s.slice(8, 10)}-${s.slice(5, 7)}`;

function isCounted(day: Date, businessOnly: boolean): boolean {
  if (!businessOnly) return true;
  const dow = day.getUTCDay();
  return dow !== 0 && dow !== 6;
}

/** Dias contados de um período dentro de um ano, repartidos por mês. */
export function splitPeriodByMonth(
  start: string,
  end: string,
  year: number,
  businessOnly: boolean,
  today?: string,
): { months: MonthCell[]; taken: number; planned: number } {
  const months: MonthCell[] = Array.from({ length: 12 }, () => ({ days: 0, ranges: [] }));
  let taken = 0;
  let planned = 0;
  const yStart = `${year}-01-01`;
  const yEnd = `${year}-12-31`;
  const from = start > yStart ? start : yStart;
  const to = end < yEnd ? end : yEnd;
  if (!start || !end || from > to) return { months, taken, planned };

  const runStart: (string | null)[] = Array(12).fill(null);
  const runEnd: (string | null)[] = Array(12).fill(null);
  for (let cur = parse(from); iso(cur) <= to; cur.setUTCDate(cur.getUTCDate() + 1)) {
    const key = iso(cur);
    const m = cur.getUTCMonth();
    if (runStart[m] === null) runStart[m] = key;
    runEnd[m] = key;
    if (!isCounted(cur, businessOnly)) continue;
    months[m].days += 1;
    if (today && key <= today) taken += 1;
    else planned += 1;
  }
  for (let m = 0; m < 12; m++) {
    if (runStart[m] && months[m].days > 0)
      months[m].ranges.push(`${ddmm(runStart[m]!)} a ${ddmm(runEnd[m]!)}`);
  }
  return { months, taken, planned };
}

/**
 * Resumo do ano por colaborador. `userIds` permite listar também quem tem 0
 * (como no Excel). Pedidos não aprovados são ignorados.
 */
export function buildVacationYearSummary(
  periods: VacationPeriod[],
  year: number,
  businessOnly: boolean,
  userIds: string[] = [],
  today: string = new Date().toLocaleDateString("sv-SE"),
): VacationYearRow[] {
  const byUser = new Map<string, VacationYearRow>();
  const ensure = (id: string) => {
    let row = byUser.get(id);
    if (!row) {
      row = {
        user_id: id,
        total: 0,
        taken: 0,
        planned: 0,
        months: Array.from({ length: 12 }, () => ({ days: 0, ranges: [] })),
      };
      byUser.set(id, row);
    }
    return row;
  };
  for (const id of userIds) ensure(id);
  const sorted = periods
    .filter((p) => p.status === "aprovado")
    .slice()
    .sort((a, b) => a.start_date.localeCompare(b.start_date));
  for (const p of sorted) {
    const part = splitPeriodByMonth(p.start_date, p.end_date, year, businessOnly, today);
    const total = part.taken + part.planned;
    if (total === 0) continue;
    const row = ensure(p.user_id);
    row.total += total;
    row.taken += part.taken;
    row.planned += part.planned;
    part.months.forEach((cell, m) => {
      row.months[m].days += cell.days;
      row.months[m].ranges.push(...cell.ranges);
    });
  }
  return Array.from(byUser.values());
}

/** Anos com férias aprovadas (inclui o ano seguinte quando um período passa a passagem de ano). */
export function vacationYears(
  periods: VacationPeriod[],
  current: number = new Date().getFullYear(),
): number[] {
  const set = new Set<number>([current]);
  for (const p of periods) {
    if (p.status !== "aprovado") continue;
    const a = Number(p.start_date.slice(0, 4));
    const b = Number(p.end_date.slice(0, 4));
    for (let y = a; y <= b && y - a < 5; y++) set.add(y);
  }
  return Array.from(set).sort((x, y) => y - x);
}

export const MONTH_NAMES = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];
