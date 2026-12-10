import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { findOverlappingTasks } from "../src/lib/tasks/schedule-conflicts";

const t = (id: string, who: string | null, from: string, to: string, extra: Record<string, unknown> = {}) => ({
  id,
  assigned_to: who,
  scheduled_for: `2026-12-10T${from}:00Z`,
  scheduled_end: `2026-12-10T${to}:00Z`,
  status: "pendente",
  ...extra,
});

describe("SUP-348 — tarefas sobrepostas a vermelho", () => {
  test("mesma pessoa com horários que se cruzam: as duas ficam marcadas", () => {
    const m = findOverlappingTasks([t("a", "paula", "09:00", "11:00"), t("b", "paula", "10:30", "12:00"), t("c", "paula", "12:00", "13:00")]);
    expect(m.get("a")?.map((x) => x.id)).toEqual(["b"]);
    expect(m.get("b")?.map((x) => x.id)).toEqual(["a"]);
    expect(m.has("c")).toBe(false); // encosta às 12:00, não sobrepõe
  });

  test("pessoas diferentes, canceladas, ausentes, apagadas e sem hora de fim não contam", () => {
    const m = findOverlappingTasks([
      t("a", "paula", "09:00", "11:00"),
      t("b", "jessica", "09:00", "11:00"),
      t("c", "paula", "10:00", "12:00", { status: "cancelado" }),
      t("d", "paula", "10:00", "12:00", { status: "ausente" }),
      t("e", "paula", "10:00", "12:00", { deleted_at: "2026-12-09T00:00:00Z" }),
      { ...t("f", "paula", "10:00", "12:00"), scheduled_end: null },
      t("g", null, "10:00", "12:00"),
    ]);
    expect(m.size).toBe(0);
  });

  test("três tarefas em cadeia: a do meio sobrepõe-se às duas", () => {
    const m = findOverlappingTasks([t("a", "p", "08:00", "10:00"), t("b", "p", "09:00", "13:00"), t("c", "p", "12:00", "14:00")]);
    expect(m.get("b")?.map((x) => x.id).sort()).toEqual(["a", "c"]);
    expect(m.get("a")?.map((x) => x.id)).toEqual(["b"]);
    expect(m.get("c")?.map((x) => x.id)).toEqual(["b"]);
  });

  test("o calendário pinta chips e cartões a vermelho com a lista no título", () => {
    const src = readFileSync("src/components/tasks/page/calendar.tsx", "utf8");
    expect(src).toContain("findOverlappingTasks(props.tasks)");
    expect(src).toContain('data-overlap={overlapped ? "true" : undefined}');
    expect(src).toContain("border-l-4 border-red-500 bg-red-50");
  });
});
