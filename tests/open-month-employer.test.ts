import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { employerOptions, matchesEmployer } from "../src/lib/ponto/closing-employer";

describe("Abrir mês para conferência — escolher por empresa (cargo / função)", () => {
  const rows = [
    { job_title: "Letras Modestas" },
    { job_title: " letras modestas " },
    { job_title: "Life Tidy" },
    { job_title: null },
  ];

  test("opções por empresa, com contagem", () => {
    const opts = employerOptions(rows);
    const letras = opts.find((o) => o.label.toLowerCase().includes("letras"));
    expect(letras?.count).toBe(2);
    expect(opts.some((o) => o.label === "Life Tidy")).toBe(true);
  });

  test("filtro escolhe só os da empresa", () => {
    const key = employerOptions(rows).find((o) => o.label === "Life Tidy")!.key;
    expect(matchesEmployer("Life Tidy", key)).toBe(true);
    expect(matchesEmployer("Letras Modestas", key)).toBe(false);
    expect(matchesEmployer("Letras Modestas", "all")).toBe(true);
  });

  test("a janela tem o filtro e mostra a empresa ao lado do nome", () => {
    const src = readFileSync("src/components/ponto/OpenMonthDialog.tsx", "utf8");
    expect(src).toContain("Filtrar por empresa (cargo / função)");
    expect(src).toContain("matchesEmployer(");
    expect(src).toContain("Selecionar todos desta empresa");
    // Continua a não deixar escolher quem já tem folha neste mês
    expect(src).toContain("disabled={!!st}");
  });
});
