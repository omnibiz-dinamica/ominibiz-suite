import { describe, test, expect } from "bun:test";
import { readFileSync } from "node:fs";
import type { MenuItem, MenuSize, ModifierGroup, ModifierOption, ItemGroupLink } from "@/lib/restaurant/menu";
import {
  addLine,
  cartTotals,
  changeFor,
  checkoutProblem,
  halfCandidates,
  lineDescription,
  lineUnitPrice,
  nextStatus,
  paymentMethodsFor,
  quickCashAmounts,
  selectionProblem,
  toRpcItems,
  type CartLine,
  type MenuData,
} from "@/lib/restaurant/pos";
import { canCancelOrder, filterOrders, ordersSummary } from "@/lib/restaurant/orders-view";
import { MODULE_TABS, ROUTE_MODULES } from "@/lib/locale";
import { resolveAvailableNavigation, type NavContext } from "@/lib/navigation";

const C = "c";
const it = (id: string, o: Partial<MenuItem> = {}): MenuItem => ({
  id, company_id: C, category_id: null, name: id, description: null, photo_path: null, price: 0,
  is_pizza: true, allow_half: true, sort_order: 0, active: true, ...o,
});
const sz = (id: string, item_id: string, name: string, price: number, sort_order = 0): MenuSize => ({
  id, company_id: C, item_id, name, price, sort_order, active: true,
});
const grp = (id: string, name: string, min: number, max: number): ModifierGroup => ({
  id, company_id: C, name, min_select: min, max_select: max, sort_order: 0, active: true,
});
const opt = (id: string, group_id: string, price: number): ModifierOption => ({
  id, company_id: C, group_id, name: id, price_delta: price, sort_order: 0, active: true,
});
const link = (item_id: string, group_id: string): ItemGroupLink => ({ item_id, group_id, company_id: C, sort_order: 0 });

// Mesmo cenário do teste SQL (docs/sql …etapa2): os valores têm de coincidir com o banco.
const menu: MenuData = {
  items: [
    it("marg", { name: "Margherita" }),
    it("cala", { name: "Calabresa" }),
    it("coca", { name: "Coca-Cola", price: 2, is_pizza: false, allow_half: false }),
    it("4q", { name: "Quatro Queijos", price: 13, allow_half: false }),
  ],
  sizes: [sz("mM", "marg", "Média", 10, 1), sz("mG", "marg", "Grande", 14, 2), sz("cM", "cala", "Média", 12, 1), sz("cG", "cala", "grande", 16, 2)],
  groups: [grp("bordas", "Bordas", 0, 1), grp("gelo", "Gelo", 1, 1)],
  options: [opt("catu", "bordas", 2), opt("ched", "bordas", 2.5), opt("comgelo", "gelo", 0)],
  links: [link("marg", "bordas"), link("cala", "bordas"), link("coca", "gelo")],
  rule: "maior",
};
const line = (o: Partial<CartLine>): CartLine => ({ key: "k", itemId: "marg", sizeId: "mM", halfItemId: null, optionIds: [], quantity: 1, notes: "", ...o });

describe("Restaurante · PDV — preços iguais ao banco", () => {
  test("Grande meio Margherita/Calabresa + Catupiry ×2 + Coca = 38 (regra maior)", () => {
    const lines = [
      line({ sizeId: "mG", halfItemId: "cala", optionIds: ["catu"], quantity: 2 }),
      line({ itemId: "coca", sizeId: null, optionIds: ["comgelo"] }),
    ];
    expect(lineUnitPrice(menu, lines[0])).toBe(18);
    expect(cartTotals(menu, lines).total).toBe(38);
  });
  test("regra média: Média meio Calabresa/Margherita = 11; desconto e taxa", () => {
    const m = { ...menu, rule: "media" as const };
    const l = [line({ itemId: "cala", sizeId: "cM", halfItemId: "marg" })];
    expect(lineUnitPrice(m, l[0])).toBe(11);
    expect(cartTotals(m, l, 1, 2.5)).toEqual({ subtotal: 11, discount: 1, fee: 2.5, total: 12.5, invalid: 0 });
  });
  test("linhas inválidas não têm preço (tamanho em falta, metade não permitida, extra de outro grupo)", () => {
    expect(lineUnitPrice(menu, line({ sizeId: null }))).toBeNull();
    expect(lineUnitPrice(menu, line({ halfItemId: "4q" }))).toBeNull();
    expect(lineUnitPrice(menu, line({ optionIds: ["comgelo"] }))).toBeNull();
    expect(lineUnitPrice(menu, line({ itemId: "coca", sizeId: "mM" }))).toBeNull();
    expect(cartTotals(menu, [line({ sizeId: null })]).invalid).toBe(1);
  });
  test("candidatas a meio a meio: mesmo tamanho pelo nome (sem maiúsculas), só pizzas meio a meio", () => {
    expect(halfCandidates(menu, "marg", "Grande").map((i) => i.id)).toEqual(["cala"]);
    expect(halfCandidates(menu, "4q", null)).toEqual([]);
  });
  test("mínimos e máximos dos extras", () => {
    expect(selectionProblem(menu, "coca", [])).toMatch(/Escolha 1 em "Gelo"/);
    expect(selectionProblem(menu, "marg", ["catu", "ched"])).toMatch(/máximo 1/);
    expect(selectionProblem(menu, "marg", ["catu"])).toBeNull();
  });
  test("linhas iguais juntam quantidades; extras em ordem diferente contam como iguais", () => {
    let l = addLine([], line({ key: "a", optionIds: ["catu"] }));
    l = addLine(l, line({ key: "b", optionIds: ["catu"], quantity: 2 }));
    l = addLine(l, line({ key: "c", notes: "sem cebola" }));
    expect(l.map((x) => x.quantity)).toEqual([3, 1]);
  });
  test("o pedido enviado não leva preços (o banco calcula)", () => {
    const rpc = toRpcItems([line({ optionIds: ["catu"], notes: "  bem passada " })]);
    expect(rpc[0]).toEqual({ item_id: "marg", size_id: "mM", half_item_id: null, option_ids: ["catu"], quantity: 1, notes: "bem passada" });
    expect(JSON.stringify(rpc)).not.toMatch(/price/);
  });
  test("descrição da linha", () => {
    expect(lineDescription(menu, line({ sizeId: "mG", halfItemId: "cala", optionIds: ["catu"] }))).toBe("Grande · ½ Calabresa · catu");
  });
});

describe("Restaurante · PDV — cobrança e estados", () => {
  test("troco e notas rápidas", () => {
    expect(changeFor(38, 50)).toBe(12);
    expect(changeFor(38, 37.99)).toBeNull();
    expect(quickCashAmounts(12.5)).toEqual([12.5, 15, 20, 50]);
  });
  test("entrega exige telefone e morada", () => {
    expect(checkoutProblem({ channel: "entrega", phone: "", address: "Rua", lines: 1 })).toMatch(/telefone/);
    expect(checkoutProblem({ channel: "balcao", phone: "", address: "", lines: 1 })).toBeNull();
    expect(checkoutProblem({ channel: "balcao", phone: "", address: "", lines: 0 })).toMatch(/produto/);
  });
  test("fluxo de estados igual ao banco", () => {
    expect(nextStatus("novo", "balcao")).toBe("em_preparo");
    expect(nextStatus("pronto", "levar")).toBe("entregue");
    expect(nextStatus("pronto", "entrega")).toBe("saiu");
    expect(nextStatus("saiu", "entrega")).toBe("entregue");
    expect(nextStatus("cancelado", "entrega")).toBeNull();
  });
  test("pagamentos por país", () => {
    expect(paymentMethodsFor("BR")).toContain("pix");
    expect(paymentMethodsFor("PT")).toContain("mbway");
    expect(paymentMethodsFor("BE")).not.toContain("pix");
  });
  test("cancelar: gestor até entregar; funcionário só o seu 'novo'", () => {
    const o = { status: "novo" as const, payment_status: "a_pagar" as const, total: 1, created_by: "u1", created_at: "" };
    expect(canCancelOrder(o, { isManager: false, userId: "u1" })).toBe(true);
    expect(canCancelOrder(o, { isManager: false, userId: "u2" })).toBe(false);
    expect(canCancelOrder({ ...o, status: "em_preparo" }, { isManager: false, userId: "u1" })).toBe(false);
    expect(canCancelOrder({ ...o, status: "em_preparo" }, { isManager: true, userId: null })).toBe(true);
    expect(canCancelOrder({ ...o, status: "entregue" }, { isManager: true, userId: null })).toBe(false);
  });
  test("lista: em curso por ordem de chegada; resumo ignora cancelados", () => {
    const base = { payment_status: "pago" as const, created_by: null };
    const list = [
      { ...base, id: "b", status: "novo" as const, total: 10, created_at: "2026-12-30T10:05:00Z" },
      { ...base, id: "a", status: "pronto" as const, total: 5, created_at: "2026-12-30T10:00:00Z" },
      { ...base, id: "c", status: "cancelado" as const, total: 99, created_at: "2026-12-30T10:10:00Z" },
      { ...base, id: "d", status: "entregue" as const, total: 7, payment_status: "a_pagar" as const, created_at: "2026-12-30T09:00:00Z" },
    ];
    expect(filterOrders(list, "em_curso").map((o) => o.id)).toEqual(["a", "b"]);
    expect(filterOrders(list, "todos").map((o) => o.id)).toEqual(["c", "b", "a", "d"]);
    expect(ordersSummary(list)).toMatchObject({ count: 3, open: 2, cancelled: 1, paidTotal: 15, unpaidTotal: 7 });
  });
});

describe("Restaurante · PDV — não afeta o sistema atual", () => {
  const base: NavContext = {
    effectiveRole: "employee", isSuperAdmin: false, companyId: "c1", vertical: "cleaning_services",
    enabledModules: ["core", "tasks", "retail_core"], employeeHasVehicle: false, contextReady: true,
  };
  const group = (ctx: NavContext) => resolveAvailableNavigation(ctx).groups.find((g) => g.id === "restaurante");
  test("funcionário sem módulo não vê nada; com módulo vê PDV e Pedidos (não o Menu)", () => {
    expect(group(base)).toBeUndefined();
    const on = { ...base, enabledModules: [...base.enabledModules, "restaurant_menu", "restaurant_orders"] as NavContext["enabledModules"] };
    expect(group(on)?.items.map((i) => i.to)).toEqual(["/app/restaurante/pdv", "/app/restaurante/pedidos"]);
    const kitchen = { ...on, enabledModules: [...on.enabledModules, "restaurant_kitchen"] as NavContext["enabledModules"] };
    expect(group(kitchen)?.items.map((i) => i.to)).toEqual(["/app/restaurante/pdv", "/app/restaurante/pedidos", "/app/restaurante/cozinha"]);
    const lojas = resolveAvailableNavigation(on).groups.find((g) => g.id === "lojas");
    expect(lojas?.items.map((i) => i.to)).toContain("/app/lojas/pdv");
  });
  test("Super Admin consegue ligar só os módulos prontos do Restaurante; outros ramos continuam ocultos", () => {
    expect(MODULE_TABS.map((t) => t.key)).toEqual(["general", "cleaning", "restaurant"]);
    expect(MODULE_TABS.find((t) => t.key === "restaurant")?.modules).toEqual([
      "restaurant_menu",
      "restaurant_tables",
      "restaurant_orders",
      "restaurant_kitchen",
      "restaurant_delivery",
      "restaurant_couriers",
      "restaurant_delivery_zones",
    ]);
  });
  test("rotas protegidas pelo módulo de pedidos", () => {
    expect(ROUTE_MODULES.find((r) => r.prefix === "/app/restaurante/pdv")?.module).toBe("restaurant_orders");
    expect(ROUTE_MODULES.find((r) => r.prefix === "/app/restaurante/pedidos")?.module).toBe("restaurant_orders");
    for (const f of ["src/routes/app.restaurante.pdv.tsx", "src/routes/app.restaurante.pedidos.tsx"]) {
      const src = readFileSync(f, "utf8");
      expect(src).toContain('<ModuleGuard module="restaurant_orders">');
      expect(src).not.toContain("ComingSoon");
    }
  });
  test("SQL: só tabelas/funções restaurant_*, escrita só por RPC, guardas PARAR", () => {
    const sql = readFileSync("docs/sql/restaurante_etapa2_pedidos_20261230_aplicar.sql", "utf8");
    const code = sql.replace(/--.*$/gm, "");
    expect(code).not.toMatch(/ALTER TABLE public\.(?!restaurant_|%I)/);
    expect(code).not.toMatch(/\bDROP\b/);
    expect(code).not.toMatch(/retail_/);
    expect(code).not.toMatch(/GRANT (INSERT|UPDATE|DELETE)[^;]*TO authenticated/);
    expect(sql).toContain("PARAR: falta a Etapa 1 (Menu)");
    expect(sql).toContain("PARAR: a Etapa 2 do Restaurante já foi aplicada");
    expect(readFileSync("docs/sql/restaurante_etapa2_pedidos_20261230_desfazer.sql", "utf8")).toContain("PARAR: já existem pedidos");
  });
});

describe("Restaurante · correções do teste real (30/12/2026)", () => {
  const read = (f: string) => readFileSync(f, "utf8");
  test("janelas simples usam ModalBody (margens) — categoria, receber, cancelar e sucesso", () => {
    expect(read("src/routes/app.restaurante.menu.tsx")).toContain('<ModalBody className="space-y-4">');
    const ped = read("src/routes/app.restaurante.pedidos.tsx");
    expect(ped.match(/<ModalBody/g)?.length).toBe(1); // Cancelar (Receber passou para PayDialog)
    expect(read("src/components/restaurant/PayDialog.tsx")).toContain("<ModalBody");
    expect(read("src/routes/app.restaurante.pdv.tsx")).toContain("<ModalBody");
  });
  test("carrinho do PDV cabe no ecrã (botão Cobrar visível) e o X do painel não tapa o Limpar", () => {
    const pdv = read("src/routes/app.restaurante.pdv.tsx");
    expect(pdv).toContain("lg:h-[calc(100dvh-11rem)]");
    expect(pdv).toContain('!isDesktop && "pr-16"');
  });
  test("fotos usam MenuPhoto (ícone se a imagem não carregar)", () => {
    for (const f of [
      "src/routes/app.restaurante.menu.tsx",
      "src/routes/app.restaurante.pdv.tsx",
      "src/components/restaurant/ItemConfigurator.tsx",
      "src/components/restaurant/MenuItemDialog.tsx",
    ]) {
      expect(read(f)).toContain("<MenuPhoto");
      expect(read(f)).not.toMatch(/<img src=\{(photo|shownPhoto)\}/);
    }
    expect(read("src/components/restaurant/MenuPhoto.tsx")).toContain("onError");
  });
});
