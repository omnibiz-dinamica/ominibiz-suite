import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  buildVacationYearSummary,
  splitPeriodByMonth,
  vacationYears,
} from "../src/lib/vacation-summary";

const ap = (user_id: string, start_date: string, end_date: string, status = "aprovado") => ({
  user_id,
  start_date,
  end_date,
  status,
});

describe("SUP-351 — soma de férias (como o Excel da Sara)", () => {
  test("dias úteis seg.–sex. por mês, datas inclusivas", () => {
    // 25/05/2026 (seg.) a 31/05/2026 (dom.) → 5 dias úteis
    const r = splitPeriodByMonth("2026-05-25", "2026-05-31", 2026, true);
    expect(r.months[4]).toEqual({ days: 5, ranges: ["25-05 a 31-05"] });
    expect(splitPeriodByMonth("2026-05-25", "2026-05-31", 2026, false).months[4].days).toBe(7);
  });

  test("período que passa a passagem de ano é repartido pelos dois anos", () => {
    // 19/12/2026 a 17/01/2027
    const dez = splitPeriodByMonth("2026-12-19", "2027-01-17", 2026, false);
    const jan = splitPeriodByMonth("2026-12-19", "2027-01-17", 2027, false);
    expect(dez.months[11]).toEqual({ days: 13, ranges: ["19-12 a 31-12"] });
    expect(jan.months[0]).toEqual({ days: 17, ranges: ["01-01 a 17-01"] });
    expect(dez.months[11].days + jan.months[0].days).toBe(30);
  });

  test("gozados até hoje e por gozar a partir de amanhã", () => {
    const r = splitPeriodByMonth("2026-12-01", "2026-12-10", 2026, false, "2026-12-06");
    expect(r.taken).toBe(6);
    expect(r.planned).toBe(4);
  });

  test("resumo: soma de vários pedidos, só aprovados, e mostra quem tem 0", () => {
    const rows = buildVacationYearSummary(
      [
        ap("henrique", "2026-01-12", "2026-01-16"),
        ap("henrique", "2026-01-26", "2026-02-06"),
        ap("henrique", "2026-05-25", "2026-05-31"),
        ap("henrique", "2026-07-01", "2026-07-10", "rejeitado"),
        ap("henrique", "2026-08-03", "2026-08-07", "pendente"),
      ],
      2026,
      true,
      ["george", "henrique"],
      "2026-12-06",
    );
    const h = rows.find((r) => r.user_id === "henrique")!;
    expect(h.months[0]).toEqual({ days: 10, ranges: ["12-01 a 16-01", "26-01 a 31-01"] });
    expect(h.months[1].days).toBe(5);
    expect(h.months[4].days).toBe(5);
    expect(h.months[6].days).toBe(0);
    expect(h.total).toBe(20);
    expect(h.taken).toBe(20);
    expect(rows.find((r) => r.user_id === "george")!.total).toBe(0);
  });

  test("anos disponíveis incluem o ano seguinte quando o período o atravessa", () => {
    expect(
      vacationYears(
        [ap("a", "2026-12-19", "2027-01-17"), ap("b", "2025-03-01", "2025-03-05", "cancelado")],
        2026,
      ),
    ).toEqual([2027, 2026]);
  });

  test("ecrã de Férias mostra a soma só à gestão", () => {
    const src = readFileSync("src/routes/app.ferias.tsx", "utf8");
    expect(src).toMatch(/\{isManager && \(\s*<VacationYearSummary/);
  });
});
