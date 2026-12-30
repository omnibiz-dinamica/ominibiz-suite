import { describe, test, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { elapsedMinutes, formatElapsed, kitchenQueue, newOrderIds, urgencyFor } from "@/lib/restaurant/kitchen";
import { NON_FISCAL_NOTICE, buildReceiptHtml, itemDetails, type ReceiptItem, type ReceiptOrder } from "@/lib/restaurant/receipt";
import { ROUTE_MODULES } from "@/lib/locale";

const o = (id: string, status: string, created_at: string) => ({ id, status: status as never, created_at });

describe("Restaurante · Cozinha", () => {
  test("fila: só novos e em preparo, por ordem de chegada", () => {
    const q = kitchenQueue([
      o("c", "novo", "2026-12-30T10:10:00Z"),
      o("a", "em_preparo", "2026-12-30T10:00:00Z"),
      o("x", "pronto", "2026-12-30T09:00:00Z"),
      o("y", "cancelado", "2026-12-30T09:30:00Z"),
      o("b", "novo", "2026-12-30T10:05:00Z"),
    ]);
    expect(q.map((i) => i.id)).toEqual(["a", "b", "c"]);
  });
  test("tempo de espera e cores (10 min atenção, 20 min atraso)", () => {
    const now = Date.parse("2026-12-30T10:30:00Z");
    expect(elapsedMinutes("2026-12-30T10:21:30Z", now)).toBe(8);
    expect(elapsedMinutes("2026-12-30T11:00:00Z", now)).toBe(0);
    expect(elapsedMinutes("lixo", now)).toBe(0);
    expect([urgencyFor(9), urgencyFor(10), urgencyFor(19), urgencyFor(20)]).toEqual(["ok", "atencao", "atencao", "atraso"]);
    expect(formatElapsed(7)).toBe("7 min");
    expect(formatElapsed(65)).toBe("1 h 05");
  });
  test("aviso sonoro só para pedidos novos que chegam depois de abrir o ecrã", () => {
    const list = [o("a", "novo", ""), o("b", "em_preparo", "")];
    expect(newOrderIds(null, list)).toEqual([]);
    expect(newOrderIds(new Set(["a", "b"]), list)).toEqual([]);
    expect(newOrderIds(new Set(["b"]), [...list, o("c", "novo", ""), o("d", "pronto", "")])).toEqual(["a", "c"]);
  });
  test("rota protegida pelos módulos de cozinha e pedidos; usa o RPC existente (sem SQL novo)", () => {
    expect(ROUTE_MODULES.find((r) => r.prefix === "/app/restaurante/cozinha")?.module).toBe("restaurant_kitchen");
    const src = readFileSync("src/routes/app.restaurante.cozinha.tsx", "utf8");
    expect(src).toContain('<ModuleGuard module="restaurant_kitchen">');
    expect(src).toContain('<ModuleGuard module="restaurant_orders">');
    expect(src).toContain("setOrderStatus");
    expect(src).not.toContain("ComingSoon");
  });
});

describe("Restaurante · Talão e comanda", () => {
  const order: ReceiptOrder = {
    number: 7, channel: "entrega", created_at: "2026-12-30T12:18:00Z",
    customer_name: "Ana <b>", customer_phone: "900000000", delivery_address: "Rua 1", notes: "tocar à campainha",
    subtotal: 14, discount: 1, delivery_fee: 2.5, total: 15.5,
    payment_status: "pago", payment_method: "dinheiro", paid_amount: 20, change_amount: 4.5,
  };
  const items: ReceiptItem[] = [
    { name: "Calabresa", size_name: "Média", half_name: "Margherita", modifiers: [{ name: "Catupiry" }], notes: "bem passada", quantity: 1, line_total: 12 },
    { name: "Coca-Cola", size_name: null, half_name: null, modifiers: [{ name: "Sem gelo" }], notes: null, quantity: 1, line_total: 2 },
  ];
  const money = (n: number) => `${n.toFixed(2).replace(".", ",")} €`;

  test("detalhes da linha", () => {
    expect(itemDetails(items[0])).toBe("Média · ½ Margherita · Catupiry");
  });
  test("talão do cliente: totais, pagamento, troco e aviso de sem valor fiscal; HTML escapado", () => {
    const h = buildReceiptHtml({ kind: "cliente", companyName: "Pizzaria & Cia", order, items, money, locale: "pt-PT" });
    expect(h).toContain("Pizzaria &amp; Cia");
    expect(h).toContain("Pedido nº 7");
    expect(h).toContain("Ana &lt;b&gt;");
    expect(h).not.toContain("Ana <b>");
    for (const t of ["Subtotal", "14,00 €", "−1,00 €", "2,50 €", "TOTAL", "15,50 €", "Pago · Dinheiro", "20,00 €", "Troco", "4,50 €", "Morada: Rua 1", NON_FISCAL_NOTICE])
      expect(h).toContain(t);
    expect(h).toContain("size: 80mm auto");
  });
  test("a pagar na entrega", () => {
    const h = buildReceiptHtml({ kind: "cliente", companyName: "X", order: { ...order, payment_status: "a_pagar", payment_method: null, paid_amount: null, change_amount: null }, items, money, locale: "pt-PT" });
    expect(h).toContain("A PAGAR NA ENTREGA");
    expect(h).not.toContain("Troco");
  });
  test("comanda da cozinha: sem preços, com detalhes e observações em destaque", () => {
    const h = buildReceiptHtml({ kind: "cozinha", companyName: "X", order, items, money, locale: "pt-PT" });
    expect(h).toContain("COZINHA");
    expect(h).toContain("Média · ½ Margherita · Catupiry");
    expect(h).toContain("» bem passada");
    expect(h).toContain("Obs.: tocar à campainha");
    expect(h).not.toContain("€");
    expect(h).not.toContain(NON_FISCAL_NOTICE);
  });
  test("Pedidos e PDV têm botões de impressão", () => {
    const ped = readFileSync("src/routes/app.restaurante.pedidos.tsx", "utf8");
    expect(ped).toContain('print(o, "cliente")');
    expect(ped).toContain('print(o, "cozinha")');
    expect(readFileSync("src/routes/app.restaurante.pdv.tsx", "utf8")).toContain("Imprimir talão");
  });
});
