import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const page = readFileSync(new URL("../src/routes/app.despesas.tsx", import.meta.url), "utf8");

describe("SUP-359 — despesas por ordem alfabética de colaborador", () => {
  test("ordem por defeito e ao limpar filtros = Nome (A-Z)", () => {
    expect(page).toContain('useState<"date_desc" | "name_asc">("name_asc")');
    expect(page).toContain('setSortBy("name_asc");');
    expect(page).not.toContain('setSortBy("date_desc");');
  });
  test("Excel e PDF usam a mesma lista ordenada da tela", () => {
    expect(page).toContain("exportToExcel(filtered, columns, meta)");
    expect(page).toContain("exportToPdf(filtered, columns, meta)");
  });
  test("filtro de colaboradores ordenado", () => {
    expect(page).toMatch(/\.map\(\(\[id, name\]\) => \(\{ id, full_name: name \}\)\)\s*\.sort\(/);
  });
});
