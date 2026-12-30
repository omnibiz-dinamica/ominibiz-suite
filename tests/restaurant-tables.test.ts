import { describe, test, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { billFor, paymentsSummary, splitEqual, tableProblem, tableTiles, type RestaurantTable, type TableSession } from "@/lib/restaurant/tables";
import { buildBillHtml, buildReceiptHtml, NON_FISCAL_NOTICE } from "@/lib/restaurant/receipt";
import { nextStatus, CHANNEL_LABEL } from "@/lib/restaurant/pos";
import { nextStatusLabel } from "@/lib/restaurant/orders-view";
import { ROUTE_MODULES, RESTAURANT_READY_MODULES } from "@/lib/locale";

const t = (id: string, o: Partial<RestaurantTable> = {}): RestaurantTable => ({
  id, company_id: "c", name: id, seats: 4, area: null, sort_order: 0, active: true, ...o,
});
const s = (id: string, table_id: string, status: "aberta" | "fechada" = "aberta"): TableSession => ({
  id, company_id: "c", table_id, table_name: table_id, guests: 2, customer_name: null, status,
  opened_at: "2026-12-30T12:00:00Z", closed_at: status === "fechada" ? "2026-12-30T13:00:00Z" : null, total: null, paid_total: null, change_amount: null,
});
const read = (p: string) => readFileSync(p, "utf8");

describe("Restaurante · Mesas (Etapa 5)", () => {
  test("conta: soma rondas não canceladas por pagar e conta as por servir", () => {
    const orders = [
      { id: "1", status: "entregue" as const, payment_status: "a_pagar" as const, total: 13, table_session_id: "S" },
      { id: "2", status: "em_preparo" as const, payment_status: "a_pagar" as const, total: 26, table_session_id: "S" },
      { id: "3", status: "cancelado" as const, payment_status: "a_pagar" as const, total: 99, table_session_id: "S" },
      { id: "4", status: "novo" as const, payment_status: "a_pagar" as const, total: 5, table_session_id: "OUTRA" },
    ];
    const b = billFor(orders, "S");
    expect(b.total).toBe(39);
    expect(b.pending).toBe(1);
    expect(b.served).toBe(1);
    expect(b.orders.length).toBe(3);
  });

  test("dividir em partes iguais ao cêntimo, soma igual ao total", () => {
    expect(splitEqual(10, 3)).toEqual([3.34, 3.33, 3.33]);
    expect(splitEqual(13, 2)).toEqual([6.5, 6.5]);
    const parts = splitEqual(47.99, 7);
    expect(Math.round(parts.reduce((a, b) => a + b, 0) * 100)).toBe(4799);
    expect(splitEqual(5, 0)).toEqual([5]);
  });

  test("pagamentos: mesmas regras do banco (falta, troco só em dinheiro)", () => {
    expect(paymentsSummary(13, [{ method: "cartao", amount: 10 }]).problem).toBe("missing");
    expect(paymentsSummary(13, [{ method: "cartao", amount: 10 }]).missing).toBe(3);
    expect(paymentsSummary(13, [{ method: "cartao", amount: 15 }]).problem).toMatch(/troco em dinheiro/);
    const ok = paymentsSummary(13, [{ method: "cartao", amount: 6.5 }, { method: "dinheiro", amount: 10 }]);
    expect(ok).toMatchObject({ problem: null, paid: 16.5, change: 3.5 });
    expect(paymentsSummary(13, [{ method: "dinheiro", amount: NaN }]).problem).toMatch(/inválido/);
  });

  test("mapa: só mesas ativas, por área e número; conta aberta associada", () => {
    const tiles = tableTiles([t("Mesa 10"), t("Mesa 2"), t("Velha", { active: false }), t("E1", { area: "Esplanada" })], [s("S1", "Mesa 2"), s("S0", "Mesa 10", "fechada")]);
    expect(tiles.map((x) => x.table.name)).toEqual(["Mesa 2", "Mesa 10", "E1"]);
    expect(tiles[0].session?.id).toBe("S1");
    expect(tiles[1].session).toBeNull();
  });

  test("validação do formulário de mesa", () => {
    expect(tableProblem({ name: " ", seats: "" })).toMatch(/nome/);
    expect(tableProblem({ name: "Mesa 1", seats: "0" })).toMatch(/Lugares/);
    expect(tableProblem({ name: "Mesa 1", seats: "abc" })).toMatch(/Lugares/);
    expect(tableProblem({ name: "Mesa 1", seats: "" })).toBeNull();
  });

  test("canal mesa: servir sem passar por entrega, rótulo 'Servido'", () => {
    expect(CHANNEL_LABEL.mesa).toBe("Mesa");
    expect(nextStatus("pronto", "mesa")).toBe("entregue");
    expect(nextStatusLabel("entregue", "mesa")).toBe("Servido");
    expect(nextStatusLabel("entregue", "balcao")).toBe("Entregue");
  });

  test("talão de ronda mostra a mesa e 'na conta da mesa'; conta da mesa sem valor fiscal", () => {
    const html = buildReceiptHtml({
      kind: "cliente", companyName: "Teste",
      order: { number: 4, channel: "mesa", table_name: "Mesa 1", created_at: "2026-12-30T12:00:00Z", customer_name: null, customer_phone: null, delivery_address: null, notes: null,
        subtotal: 13, discount: 0, delivery_fee: 0, total: 13, payment_status: "a_pagar", payment_method: null, paid_amount: null, change_amount: null },
      items: [], money: (n) => n.toFixed(2), locale: "pt-PT",
    });
    expect(html).toContain("Mesa 1");
    expect(html).toContain("NA CONTA DA MESA");
    const bill = buildBillHtml({
      companyName: "Teste", tableName: "Mesa <1>", openedAt: "2026-12-30T12:00:00Z", guests: 2, closed: true, split: 2, change: 3.5,
      orders: [{ number: 4, created_at: "2026-12-30T12:00:00Z", total: 13, discount: 0, items: [{ name: "Pizza", size_name: null, half_name: null, modifiers: [], notes: null, quantity: 1, line_total: 13 }] }],
      payments: [{ method: "cartao", amount: 6.5 }, { method: "dinheiro", amount: 10 }], money: (n) => n.toFixed(2), locale: "pt-PT",
    });
    expect(bill).toContain("Mesa &lt;1&gt;");
    expect(bill).toContain("13.00");
    expect(bill).toContain("6.50 cada");
    expect(bill).toContain("Troco");
    expect(bill).toContain(NON_FISCAL_NOTICE);
  });

  test("módulo e rotas: Mesas exige restaurant_tables e o Super Admin pode ligar", () => {
    expect(RESTAURANT_READY_MODULES).toContain("restaurant_tables");
    expect(ROUTE_MODULES.find((r) => r.prefix === "/app/restaurante/mesas")?.module).toBe("restaurant_tables");
    const page = read("src/routes/app.restaurante.mesas.tsx");
    expect(page).toContain('module="restaurant_tables"');
    expect(page).not.toContain("ComingSoon");
    const nav = read("src/lib/navigation.ts");
    expect(nav).toMatch(/RESTAURANT_READY_PATHS[\s\S]*"\/app\/restaurante\/mesas"/);
  });

  test("PDV em modo mesa envia sem pagamento; Pedidos não pede pagamento na mesa", () => {
    const pdv = read("src/routes/app.restaurante.pdv.tsx");
    expect(pdv).toContain('channel: "mesa", table_session_id: mesa!');
    expect(pdv).toMatch(/payment: null,\s*idempotencyKey: orderKey\.current/);
    const ped = read("src/routes/app.restaurante.pedidos.tsx");
    expect(ped).toContain('o.channel !== "mesa"');
  });

  test("SQL: guardas, cópia das funções e desfazer que repõe as versões anteriores", () => {
    const ap = read("docs/sql/restaurante_etapa5_mesas_20261230_aplicar.sql");
    expect(ap).toContain("f17e5efc864404255ce26feb058afead");
    expect(ap).toContain("b53fac5fd1a26edd30f062c13b0bba3b");
    expect(ap).toContain("uq_restaurant_sessions_open_table");
    expect(ap).toContain("Na mesa paga-se ao fechar a conta");
    const un = read("docs/sql/restaurante_etapa5_mesas_20261230_desfazer.sql");
    expect(un).toContain("PARAR");
    expect(un).toContain("restaurante_etapa5_20261230_create");
  });
});

describe("Restaurante · margem das janelas", () => {
  test("todas as janelas do Restaurante usam a margem maior (sem mudar o padrão geral)", () => {
    const { readdirSync } = require("node:fs") as typeof import("node:fs");
    const files = [
      ...readdirSync("src/routes").filter((f) => f.startsWith("app.restaurante.")).map((f) => `src/routes/${f}`),
      ...readdirSync("src/components/restaurant").filter((f) => f.endsWith(".tsx")).map((f) => `src/components/restaurant/${f}`),
    ];
    for (const f of files) {
      const opens = read(f).match(/<(Alert)?DialogContent\b[^>]*>/g) ?? [];
      for (const tag of opens) expect(`${f}: ${tag}`).toContain("RESTAURANT_MODAL");
    }
    expect(read("src/components/restaurant/modal.ts")).toContain("sm:[&>div]:px-7");
    expect(read("src/components/ui/dialog.tsx")).toContain("px-4 py-4 sm:px-5 sm:py-5");
  });
});

describe("Restaurante · gerar várias mesas", () => {
  const { bulkTableNames, bulkTablesProblem, nextTableNumber } = require("@/lib/restaurant/tables") as typeof import("@/lib/restaurant/tables");
  test("próximo número livre por nome base", () => {
    expect(nextTableNumber([])).toBe(1);
    expect(nextTableNumber(["Mesa 1", "mesa 12", "Balcão", "Esplanada 3"])).toBe(13);
    expect(nextTableNumber(["Mesa 1", "Esplanada 3"], "Esplanada")).toBe(4);
  });
  test("gera a sequência e salta nomes que já existem (sem duplicar)", () => {
    const r = bulkTableNames({ prefix: "Mesa", start: 1, count: 5, existing: ["Mesa 2", "MESA 4"] });
    expect(r.names).toEqual(["Mesa 1", "Mesa 3", "Mesa 5"]);
    expect(r.skipped).toEqual(["Mesa 2", "Mesa 4"]);
    expect(bulkTableNames({ prefix: " Esplanada ", start: 10, count: 2, existing: [] }).names).toEqual(["Esplanada 10", "Esplanada 11"]);
  });
  test("validação: quantidade 1..100, início, lugares, nome base", () => {
    const ok = { prefix: "Mesa", start: "1", count: "10", seats: "4" };
    expect(bulkTablesProblem(ok)).toBeNull();
    expect(bulkTablesProblem({ ...ok, count: "0" })).toMatch(/Quantidade/);
    expect(bulkTablesProblem({ ...ok, count: "101" })).toMatch(/Quantidade/);
    expect(bulkTablesProblem({ ...ok, start: "x" })).toMatch(/Começar/);
    expect(bulkTablesProblem({ ...ok, seats: "0" })).toMatch(/Lugares/);
    expect(bulkTablesProblem({ ...ok, prefix: " " })).toMatch(/nome base/);
  });
  test("o ecrã usa um único insert para todas as mesas", () => {
    const page = read("src/routes/app.restaurante.mesas.tsx");
    expect(page).toContain("Gerar várias");
    expect(page).toContain('mdb("restaurant_tables").insert(rows)');
  });
});
