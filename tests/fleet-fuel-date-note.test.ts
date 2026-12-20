import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { FUEL_NOTE_MAX, fuelAmount, fuelInputProblem } from "../src/lib/fleet/fuel-record";

const page = readFileSync(new URL("../src/routes/app.frota.tsx", import.meta.url), "utf8");
const now = new Date("2026-12-20T12:00:00Z");
const ok = { recordedAtIso: "2026-12-19T08:30:00Z", km: "120500", liters: "40", pricePerLiter: "1.659", note: "" };

describe("Frota — data, observação, foto do recibo e edição pelo gestor (20/12/2026)", () => {
  test("validação: data obrigatória e não futura; números válidos; observação até 1000", () => {
    expect(fuelInputProblem(ok, now)).toBeNull();
    expect(fuelInputProblem({ ...ok, recordedAtIso: null }, now)).toBe("Indique a data do abastecimento");
    expect(fuelInputProblem({ ...ok, recordedAtIso: "2026-12-21T08:00:00Z" }, now)).toContain("futuro");
    expect(fuelInputProblem({ ...ok, recordedAtIso: "2026-12-20T12:05:00Z" }, now)).toBeNull(); // tolerância 10 min
    expect(fuelInputProblem({ ...ok, liters: "0" }, now)).toContain("números válidos");
    expect(fuelInputProblem({ ...ok, note: "x".repeat(FUEL_NOTE_MAX + 1) }, now)).toContain("1000");
    expect(fuelAmount("40", "1.659")).toBe(66.36);
  });

  test("registo grava a data escolhida e a observação; foto chama-se 'Foto do recibo'", () => {
    expect(page).toContain("recorded_at: recordedAtIso!,");
    expect(page).toContain("note: note.trim() || null,");
    expect(page).toContain('<Label htmlFor="fuel-recorded-at">Data do abastecimento</Label>');
    expect(page).toContain("<Label>Foto do recibo</Label>");
    expect(page).not.toContain("Foto da bomba");
  });

  test("histórico: coluna Observação e botão Editar só para gestor", () => {
    expect(page).toContain('<th className="py-2 pr-3">Observação</th>');
    expect(page).toContain('aria-label="Editar abastecimento" onClick={() => setEditingRecord(r)}');
    expect(page).toContain("{editingRecord && isManager && (");
    expect(page).toContain('.eq("id", record.id)\n        .eq("company_id", companyId)');
  });
});
