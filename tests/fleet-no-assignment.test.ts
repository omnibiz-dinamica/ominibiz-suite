import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolveAvailableNavigation } from "@/lib/navigation";

const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

const ctx = (enabledModules: string[], employeeHasVehicle: boolean) => ({
  effectiveRole: "employee" as const,
  isSuperAdmin: false,
  companyId: "c1",
  vertical: "cleaning" as never,
  enabledModules: enabledModules as never,
  employeeHasVehicle,
  contextReady: true,
});

const hasFrota = (c: ReturnType<typeof ctx>) =>
  resolveAvailableNavigation(c).groups.some((g) => g.items.some((i) => i.to === "/app/frota"));

describe("Frota sem vínculo obrigatório (15/12/2026)", () => {
  test("funcionário vê a Frota sem veículo associado, se o módulo estiver ativo", () => {
    expect(hasFrota(ctx(["tasks", "time_clock", "fleet"], false))).toBe(true);
    expect(hasFrota(ctx(["tasks", "time_clock", "fleet"], true))).toBe(true);
  });

  test("módulo Frota desligado continua a esconder o menu", () => {
    expect(hasFrota(ctx(["tasks", "time_clock"], true))).toBe(false);
  });

  test("funcionário escolhe entre os veículos ativos; associados primeiro", () => {
    const page = read("../src/routes/app.frota.tsx");
    expect(page).toContain('.filter((v) => mine.has(v.id) || v.status === "ativo")');
    expect(page).toContain("{(isManager || driverVehicles.length > 0) && (");
  });

  test("SQL: só veículos ativos da própria empresa, em nome próprio, km pelo banco", () => {
    const sql = read("../docs/sql/frota_sem_vinculo_20261215_aplicar.sql");
    expect(sql).toContain("USING (status = 'ativo' AND public.is_company_member(auth.uid(), company_id))");
    expect(sql).toContain("driver_id = auth.uid()");
    expect(sql).toContain("AND v.company_id = fuel_records.company_id");
    expect(sql).toContain("AFTER INSERT ON public.fuel_records");
    const undo = read("../docs/sql/frota_sem_vinculo_20261215_desfazer.sql");
    expect(undo).toContain('CREATE POLICY "drivers insert fuel for assigned vehicles"');
  });
});
