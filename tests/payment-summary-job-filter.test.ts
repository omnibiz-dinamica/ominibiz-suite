import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { jobKey, jobOptions, matchesJob, NO_JOB } from "../src/lib/ponto/job-filter";

describe("Resumo para pagamento — filtro por Cargo / Função", () => {
  const jobs = new Map<string, string | null>([
    ["a", "Limpeza"],
    ["b", " limpeza  "],
    ["c", "Motorista"],
    ["d", null],
  ]);

  test("opções sem repetidos, ordenadas, com 'sem cargo' quando há vazios", () => {
    expect(jobOptions(["a", "b", "c", "d"], jobs)).toEqual({
      options: [
        { key: "limpeza", label: "Limpeza" },
        { key: "motorista", label: "Motorista" },
      ],
      hasEmpty: true,
    });
    expect(jobOptions(["a", "c"], jobs).hasEmpty).toBe(false);
  });

  test("filtra pelo cargo normalizado, sem cargo e todos", () => {
    expect(matchesJob(jobs.get("b"), jobKey("Limpeza"))).toBe(true);
    expect(matchesJob(jobs.get("c"), "limpeza")).toBe(false);
    expect(matchesJob(jobs.get("d"), NO_JOB)).toBe(true);
    expect(matchesJob(jobs.get("a"), NO_JOB)).toBe(false);
    expect(matchesJob(jobs.get("c"), "all")).toBe(true);
  });

  test("o ecrã tem o seletor e os totais seguem o filtro", () => {
    const src = readFileSync("src/routes/app.ponto_.pagamento.tsx", "utf8");
    expect(src).toContain('data-testid="pay-job-filter"');
    expect(src).toContain("matchesJob(jobs.get(e.employee_id), jobFilter)");
  });
});
