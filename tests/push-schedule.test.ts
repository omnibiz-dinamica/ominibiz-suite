import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { planPushSchedule, wallDayBounds, type PushDayTask } from "../src/lib/tasks/push-schedule";

const D = "2026-11-23";
const at = (h: string) => `${D}T${h}:00.000Z`;
const task = (id: string, s: string, e: string, extra: Partial<PushDayTask> = {}): PushDayTask => ({
  id, label: id, start: at(s), end: at(e), status: "pendente", hasPunch: false, ...extra,
});
const END = wallDayBounds(D).end;
const hm = (iso: string) => iso.slice(11, 16);

describe("Empurrar as seguintes (mesmo funcionário, mesmo dia)", () => {
  test("exemplo do Eduardo: nova 07–09 empurra 08–09 → 09–10 e 09–10 → 10–11", () => {
    const p = planPushSchedule(at("07:00"), at("09:00"), [task("a", "08:00", "09:00"), task("b", "09:00", "10:00")], END);
    expect(p.moves.map((m) => [m.id, hm(m.toStart), hm(m.toEnd)])).toEqual([
      ["a", "09:00", "10:00"],
      ["b", "10:00", "11:00"],
    ]);
    expect(p.blocked).toEqual([]);
  });

  test("mantém a duração de cada cliente e pára no primeiro intervalo livre", () => {
    const p = planPushSchedule(at("07:00"), at("09:00"), [
      task("a", "08:00", "10:30"), // 2h30
      task("b", "13:00", "14:00"), // já depois do fim empurrado (11:30): não muda
    ], END);
    expect(p.moves.map((m) => [m.id, hm(m.toStart), hm(m.toEnd)])).toEqual([["a", "09:00", "11:30"]]);
  });

  test("tarefa iniciada/com ponto não muda e as seguintes vão para depois dela", () => {
    const p = planPushSchedule(at("07:00"), at("09:30"), [
      task("a", "08:00", "09:00", { status: "em_andamento" }),
      task("b", "09:00", "10:00", { hasPunch: true }),
      task("c", "09:30", "10:30"),
    ], END);
    expect(p.blocked.map((b) => [b.id, b.reason])).toEqual([["a", "started"], ["b", "started"]]);
    expect(p.moves.map((m) => [m.id, hm(m.toStart), hm(m.toEnd)])).toEqual([["c", "10:00", "11:00"]]);
  });

  test("não passa da meia-noite; canceladas e ausentes ignoradas; começa antes e já iniciada só avisa", () => {
    const p = planPushSchedule(at("21:00"), at("23:30"), [
      task("x", "20:30", "21:30", { status: "em_andamento" }),
      task("y", "22:00", "23:00", { status: "cancelado" }),
      task("z", "22:30", "23:30"),
    ], END);
    expect(p.blocked.map((b) => [b.id, b.reason])).toEqual([["x", "starts_before"], ["z", "past_midnight"]]);
    expect(p.moves).toEqual([]);
  });

  test("06/12: começa antes mas sobrepõe-se → vai para depois da nova tarefa, em cadeia", () => {
    // Nova 12:00–14:00; HappyKot 11:30–13:30 (pendente) e outra às 14:00–15:00.
    const p = planPushSchedule(at("12:00"), at("14:00"), [
      task("hk", "11:30", "13:30"),
      task("n", "14:00", "15:00"),
      task("antes", "09:00", "11:00"),
    ], END);
    expect(p.blocked).toEqual([]);
    expect(p.moves.map((m) => [m.id, hm(m.toStart), hm(m.toEnd)])).toEqual([
      ["hk", "14:00", "16:00"],
      ["n", "16:00", "17:00"],
    ]);
  });

  test("06/12: começa antes, já com ponto → não muda e fica o aviso", () => {
    const p = planPushSchedule(at("12:00"), at("14:00"), [task("hk", "11:30", "13:30", { hasPunch: true })], END);
    expect(p.blocked.map((b) => [b.id, b.reason])).toEqual([["hk", "starts_before"]]);
    expect(p.moves).toEqual([]);
  });

  test("formulário: botão na criação e na edição (sem recorrência); aplica depois de gravar", () => {
    const form = readFileSync("src/components/tasks/page/task-form.tsx", "utf8");
    expect(form).toContain('data-testid="push-schedule-preview"');
    // 29/11/2026: também ao editar o horário (só a ocorrência; a série nunca muda).
    expect(form).toContain("{!recurrence.enabled && !pushPlans && (");
    expect(form).not.toContain("{!initial && !recurrence.enabled && !pushPlans && (");
    // A própria tarefa editada não é empurrada.
    expect(form).toMatch(/fetchPushDayTasks\(companyId, assigneeId, dateKey\)\)\.filter\(\s*\(t\) => t\.id !== initial\?\.id/);
    expect(form).toContain("if (pushMovesRef.current.length > 0) {");
    expect(form).toContain('initial ? tt("Empurrar e gravar") : tt("Empurrar e criar")');
    expect(form.indexOf("const moved = await applyPushMoves(companyId, moves);")).toBeGreaterThan(
      form.indexOf('.from("tasks")\n                  .insert('),
    );
  });
});

import { findFreeSlot, overlappingTasks } from "../src/lib/tasks/push-schedule";

describe("arrastar para um dia com tarefa no mesmo horário", () => {
  const day = wallDayBounds(D);
  test("sugere o primeiro horário livre com a mesma duração", () => {
    const busy = [task("a", "08:00", "09:00"), task("b", "09:00", "10:30"), task("c", "12:00", "13:00")];
    const slot = findFreeSlot(at("08:00"), 60, busy, day.start, day.end);
    expect(slot && [hm(slot.start), hm(slot.end)]).toEqual(["10:30", "11:30"]);
    expect(overlappingTasks(at("08:00"), at("09:00"), busy).map((t) => t.id)).toEqual(["a"]);
  });
  test("sem espaço até à meia-noite procura desde o início do dia; canceladas não ocupam", () => {
    const busy = [task("a", "20:00", "23:59"), task("x", "06:00", "07:00", { status: "cancelado" })];
    const slot = findFreeSlot(at("22:00"), 120, busy, day.start, day.end);
    expect(slot && [hm(slot.start), hm(slot.end)]).toEqual(["00:00", "02:00"]);
  });
});

describe("30/11/2026 — empurrar ao editar recorrência", () => {
  const dialog = readFileSync("src/components/tasks/EditRecurrenceDialog.tsx", "utf8");
  const lib = readFileSync("src/lib/tasks/push-schedule.ts", "utf8");
  test("botão no aviso de conflito da edição da série/ocorrência", () => {
    expect(dialog).toContain('data-testid="recurrence-push-preview"');
    expect(dialog).toContain('data-testid="recurrence-push-confirm"');
    expect(dialog).toContain("Salvar mesmo assim");
  });
  test("ocorrências da própria série e a própria tarefa não são empurradas", () => {
    expect(dialog).toMatch(/excludeRecurrenceId: scope === "this" \? null : recurrence\.id/);
    expect(dialog).toContain("excludeTaskId: fromTask?.id ?? null");
    expect(lib).toMatch(/!\(excludeRecurrenceId && r\.recurrence_id === excludeRecurrenceId\)/);
    expect(lib).toContain("(t) => t.id !== opts.excludeTaskId");
  });
  test("empurra só depois de gravar; erro descarta o empurrar", () => {
    const saveIdx = dialog.indexOf("await recurrenceUpdate(");
    const pushIdx = dialog.indexOf("await applyPushMoves(recurrence.company_id, moves)");
    expect(pushIdx).toBeGreaterThan(saveIdx);
    expect(dialog).toMatch(/catch \(e\) \{\s*pushMovesRef\.current = \[\];/);
  });
});
