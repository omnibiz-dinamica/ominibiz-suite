import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  buildRecurrenceInsert,
  buildTaskInsert,
  conflictProposals,
  defaultItems,
  duplicateKey,
  itemTimes,
  newGroupIds,
  shiftItemsTo,
  shiftMinutes,
  validateReplicate,
  type ReplicateSource,
} from "../src/lib/tasks/bulk-replicate";

const src = (p: Partial<ReplicateSource>): ReplicateSource => ({
  id: crypto.randomUUID(),
  title: "Truckstop",
  description: null,
  assigned_to: "u1",
  client_id: "c1",
  priority: "media",
  scheduled_for: "2026-11-23T23:00:00.000Z",
  scheduled_end: "2026-11-24T02:30:00.000Z",
  absence_grace_minutes: 15,
  punch_mode_override: null,
  schedule_name: null,
  task_group_id: null,
  recurrence_date: "2026-11-23",
  ...p,
});
const ctx = { companyId: "co", userId: "mgr" };

describe("datas e horários das cópias", () => {
  test("a semana copiada mantém os dias da semana", () => {
    const seg = src({ scheduled_for: "2026-11-23T08:00:00.000Z", scheduled_end: "2026-11-23T12:00:00.000Z", recurrence_date: null });
    const qua = src({ scheduled_for: "2026-11-25T09:00:00.000Z", scheduled_end: "2026-11-25T11:00:00.000Z", recurrence_date: null });
    const items = defaultItems([qua, seg], "2026-11-30");
    expect(items.map((i) => i.date)).toEqual(["2026-11-30", "2026-12-02"]);
    expect(items[0]).toMatchObject({ startTime: "08:00", endTime: "12:00" });
    expect(shiftItemsTo(items, "2026-12-07").map((i) => i.date)).toEqual(["2026-12-07", "2026-12-09"]);
  });
  test("turno da noite passa a meia-noite", () => {
    const [it] = defaultItems([src({})], "2026-12-01");
    expect(itemTimes(it)).toEqual({
      scheduled_for: "2026-12-01T23:00:00.000Z",
      scheduled_end: "2026-12-02T02:30:00.000Z",
      due_at: "2026-12-02T02:30:00.000Z",
    });
    expect(shiftMinutes(it)).toBe(210);
  });
  test("horário alterado pelo gestor é o que vale", () => {
    const [it] = defaultItems([src({})], "2026-12-01");
    const t = itemTimes({ ...it, startTime: "22:00", endTime: "01:00" });
    expect(t.scheduled_for).toBe("2026-12-01T22:00:00.000Z");
    expect(t.scheduled_end).toBe("2026-12-02T01:00:00.000Z");
  });
  test("validação", () => {
    const [it] = defaultItems([src({})], "2026-12-01");
    expect(validateReplicate([it], { frequency: "none", endDate: null })).toEqual([]);
    expect(validateReplicate([{ ...it, startTime: "", endTime: "03:00" }], { frequency: "none", endDate: null })).toHaveLength(1);
    expect(validateReplicate([{ ...it, endTime: "23:00" }], { frequency: "none", endDate: null })).toHaveLength(1);
    expect(validateReplicate([it], { frequency: "weekly", endDate: "2026-11-30" })).toHaveLength(1);
    expect(validateReplicate([{ ...it, source: { ...it.source, assigned_to: null } }], { frequency: "none", endDate: null })).toHaveLength(1);
  });
});

describe("o que é gravado", () => {
  test("cópia única copia os dados e não leva id/estado da original", () => {
    const [it] = defaultItems([src({ schedule_name: "Klein" })], "2026-12-01");
    const row = buildTaskInsert(it, ctx, new Map());
    expect(row).toMatchObject({ company_id: "co", created_by: "mgr", assigned_to: "u1", client_id: "c1", schedule_name: "Klein", recurrence_date: "2026-12-01" });
    expect("id" in row).toBe(false);
    expect("status" in row).toBe(false);
  });
  test("recorrências: diária, semanal, quinzenal e mensal", () => {
    const [it] = defaultItems([src({})], "2026-12-01"); // terça
    const w = buildRecurrenceInsert(it, { frequency: "weekly", endDate: null }, ctx, new Map());
    expect(w).toMatchObject({ frequency: "weekly", interval_weeks: 1, weekdays: [2], scheduled_time: "23:00:00", duration_minutes: 210, start_date: "2026-12-01", end_date: null });
    expect(buildRecurrenceInsert(it, { frequency: "biweekly", endDate: "2027-01-31" }, ctx, new Map())).toMatchObject({ frequency: "weekly", interval_weeks: 2, end_date: "2027-01-31" });
    expect(buildRecurrenceInsert(it, { frequency: "daily", endDate: null }, ctx, new Map())).toMatchObject({ frequency: "daily", weekdays: [] });
    expect(buildRecurrenceInsert(it, { frequency: "monthly", endDate: null }, ctx, new Map())).toMatchObject({ frequency: "monthly", monthly_rule: { day_of_month: 1 } });
  });
  test("equipa copiada continua junta, com grupo novo", () => {
    const a = src({ task_group_id: "g1", assigned_to: "u1" });
    const b = src({ task_group_id: "g1", assigned_to: "u2" });
    const solo = src({ task_group_id: "g2", assigned_to: "u3" });
    const items = defaultItems([a, b, solo], "2026-12-01");
    const groups = newGroupIds(items, () => "novo");
    const rows = items.map((it) => buildTaskInsert(it, ctx, groups));
    expect(rows.filter((r) => r.task_group_id === "novo")).toHaveLength(2);
    expect(rows.find((r) => r.assigned_to === "u3")?.task_group_id).toBeNull();
  });
  test("chave de duplicado: funcionário + cliente + dia + hora", () => {
    const [it] = defaultItems([src({})], "2026-12-01");
    const row = buildTaskInsert(it, ctx, new Map());
    expect(duplicateKey(row)).toBe(duplicateKey({ assigned_to: "u1", client_id: "c1", recurrence_date: "2026-12-01", scheduled_for: "2026-12-01T23:00:00.000Z" }));
    expect(duplicateKey(row)).not.toBe(duplicateKey({ assigned_to: "u1", client_id: "c1", recurrence_date: "2026-12-01", scheduled_for: "2026-12-01T22:00:00.000Z" }));
    expect(conflictProposals([it])).toEqual([{ assignee_id: "u1", start_at: "2026-12-01T23:00:00.000Z", end_at: "2026-12-02T02:30:00.000Z" }]);
  });
});

describe("integração na página", () => {
  const page = readFileSync("src/routes/app.tarefas.tsx", "utf8");
  const lib = readFileSync("src/lib/tasks/bulk-replicate.ts", "utf8");
  test("botão só na barra de seleção do gestor", () => {
    expect(page).toContain('data-testid="bulk-replicate"');
    expect(page).toMatch(/isManager && currentCompanyId && user\?\.id && \(\s*<ReplicateTasksDialog/);
  });
  test("nunca altera a tarefa original e trata série duplicada", () => {
    expect(lib).not.toMatch(/\.update\(/);
    expect(lib).toContain("RECURRENCE_DUPLICATE_ACTIVE");
    expect(lib).toContain('"recurrence_materialize"');
  });
});
