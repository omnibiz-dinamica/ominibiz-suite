import { describe, test, expect } from "bun:test";
import { readFileSync } from "node:fs";

// 30/12/2026: em Tarefas › Calendário, escolher a semana (ou o dia/mês/ano) num calendário.
describe("Tarefas · escolher o período no calendário", () => {
  const src = readFileSync("src/components/tasks/page/calendar.tsx", "utf8");
  test("o rótulo do período abre um seletor de data", () => {
    expect(src).toContain('data-testid="calendar-period-picker"');
    expect(src).toContain("<PopoverTrigger asChild>");
  });
  test("semana começa na segunda, mostra o nº da semana e destaca a semana visível", () => {
    expect(src).toContain("weekStartsOn={1}");
    expect(src).toContain('showWeekNumber={mode === "week"}');
    expect(src).toContain("semana: { from: weekDays[0], to: weekDays[6] }");
  });
  test("escolher um dia só move o cursor (não muda dados nem filtros)", () => {
    expect(src).toMatch(/onSelect=\{\(day\) => \{\s*if \(!day\) return;\s*setCursor\(day\);\s*setPickerOpen\(false\);/);
  });
  test("setas e Hoje continuam a existir", () => {
    expect(src).toContain("addPeriod(-1)");
    expect(src).toContain("addPeriod(1)");
    expect(src).toContain('tr("Hoje")');
  });
});
