import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { paidDayOffStatus } from "../src/lib/punch/off-schedule";

const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

describe("FOLGA REMUNERADA sem bloqueio (26/12/2026)", () => {
  test("folga 'ausente' conta como pendente; o resto não muda", () => {
    expect(paidDayOffStatus("ausente", "FOLGA REMUNERADA")).toBe("pendente");
    expect(paidDayOffStatus("ausente", "  folga remunerada ")).toBe("pendente");
    expect(paidDayOffStatus("ausente", "KFC Marie-Prob")).toBe("ausente");
    expect(paidDayOffStatus("ausente", null)).toBe("ausente");
    expect(paidDayOffStatus("cancelado", "FOLGA REMUNERADA")).toBe("cancelado");
    expect(paidDayOffStatus("autorizado", "FOLGA REMUNERADA")).toBe("autorizado");
  });

  test("o ecrã do ponto usa o estado ajustado (Iniciar em vez de Solicitar autorização)", () => {
    const page = read("../src/routes/app.ponto.tsx");
    expect(page).toContain("paidDayOffStatus(resolveOperationalStatus(t), t.client_id ? clientsMap[t.client_id] : null)");
    expect(page).toContain("const operationalStatus = statusFor(t);");
    expect(page).toContain("const nextOperationalStatus = statusFor(nextStartable);");
  });

  test("SQL: só a folga sai da varredura de ausentes e pode iniciar à mão; com proteções", () => {
    const sql = read("../docs/sql/folga_sem_bloqueio_20261226_aplicar.sql");
    expect(sql).toContain("md5(d1) <> '1ffd57183f72a9dd34355867b65669f8'");
    expect(sql).toContain("md5(d2) <> '9dace274d67ce2418c9cc2567a0ac67a'");
    expect(sql).toContain("lower(btrim(COALESCE(cli_fr.name, ''))) = 'folga remunerada'");
    expect(sql).toContain("PARAR: este script já foi aplicado");
    const undo = read("../docs/sql/folga_sem_bloqueio_20261226_desfazer.sql");
    expect(undo).toContain("EXECUTE r.def;");
  });
});
