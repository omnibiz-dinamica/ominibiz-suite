import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const pdv = readFileSync(new URL("../src/routes/app.lojas.pdv.tsx", import.meta.url), "utf8");

describe("PDV — layout etapa 2 (17/12/2026), só visual", () => {
  test("duas colunas no desktop, carrinho fixo na altura útil com rodapé fixo", () => {
    expect(pdv).toContain("lg:grid-cols-[minmax(0,1fr)_25rem]");
    expect(pdv).toContain("lg:sticky lg:top-4 lg:h-[calc(100dvh-7rem)]");
    expect(pdv).toContain("min-h-0 flex-1 space-y-4 overflow-y-auto");
    expect(pdv).toContain('className="h-[52px] w-full text-base font-semibold"');
  });

  test("busca grande com foco e Enter a adicionar; categorias em pills", () => {
    expect(pdv).toContain('onKeyDown={(e) => e.key === "Enter" && onSearchEnter()}');
    expect(pdv).toMatch(/autoFocus\s+className="h-12/);
    expect(pdv).toContain('role="tablist" aria-label="Categorias"');
  });

  test("cartão com preço em destaque e estado de estoque com ícone e texto", () => {
    expect(pdv).toContain("text-lg font-semibold leading-none tabular-nums");
    expect(pdv).toContain("<PackageX className=\"h-3.5 w-3.5\" /> Sem estoque");
    expect(pdv).toContain("Tudo no carrinho");
  });

  test("troco e valor em falta em destaque; Finalizar mostra o motivo quando bloqueado", () => {
    expect(pdv).toContain(">Troco</span>");
    expect(pdv).toContain(">Em falta</span>");
    expect(pdv).toContain("{blockReason && priced.length > 0 && (");
  });

  test("regras de venda intactas", () => {
    expect(pdv).toContain("disabled={!calc.ok || discountTooHigh || !!stockProblem || finish.isPending}");
    expect(pdv).toContain("idempotencyKey: saleKey.current");
    expect(pdv).toContain("disabled={s <= 0}");
  });
});
