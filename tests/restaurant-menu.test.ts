import { describe, test, expect } from "bun:test";
import { readFileSync } from "node:fs";
import {
  filterMenuItems,
  halfPizzaPrice,
  itemFromPrice,
  menuItemProblem,
  menuPhotoPath,
  menuPhotoProblem,
  modifierGroupProblem,
  parseMoney,
  type MenuItem,
  type MenuSize,
} from "@/lib/restaurant/menu";
import { DEFAULT_ENABLED_MODULES, MODULE_CATALOG, ROUTE_MODULES } from "@/lib/locale";
import { resolveAvailableNavigation, type NavContext } from "@/lib/navigation";

const C = "11111111-1111-1111-1111-111111111111";
const item = (o: Partial<MenuItem>): MenuItem => ({
  id: "i1",
  company_id: C,
  category_id: null,
  name: "Margherita",
  description: null,
  photo_path: null,
  price: 9,
  is_pizza: true,
  allow_half: true,
  sort_order: 0,
  active: true,
  ...o,
});
const size = (o: Partial<MenuSize>): MenuSize => ({ id: "s", company_id: C, item_id: "i1", name: "M", price: 10, sort_order: 0, active: true, ...o });
const form = (o: Partial<Parameters<typeof menuItemProblem>[0]> = {}) => ({
  name: "Margherita",
  description: "",
  price: "9,50",
  is_pizza: true,
  allow_half: false,
  sizes: [] as { name: string; price: string }[],
  ...o,
});

describe("Restaurante · Menu — regras", () => {
  test("parseMoney aceita vírgula/ponto e recusa negativos e lixo", () => {
    expect(parseMoney("9,5")).toBe(9.5);
    expect(parseMoney(" 12.40 ")).toBe(12.4);
    expect(parseMoney("0")).toBe(0);
    expect(parseMoney("-1")).toBeNull();
    expect(parseMoney("abc")).toBeNull();
    expect(parseMoney("1,234")).toBeNull();
    expect(parseMoney("")).toBeNull();
  });

  test("preço meio a meio: maior ou média", () => {
    expect(halfPizzaPrice(12, 9, "maior")).toBe(12);
    expect(halfPizzaPrice(12, 9, "media")).toBe(10.5);
    expect(halfPizzaPrice(9.99, 10.5, "media")).toBe(10.25);
  });

  test("preço do botão: base sem tamanhos; menor tamanho ativo com 'desde'", () => {
    expect(itemFromPrice(item({}), [])).toEqual({ price: 9, from: false });
    const sizes = [size({ id: "a", price: 14, sort_order: 2 }), size({ id: "b", price: 11, sort_order: 1 }), size({ id: "c", price: 5, active: false })];
    expect(itemFromPrice(item({}), sizes)).toEqual({ price: 11, from: true });
    expect(itemFromPrice(item({}), [size({ price: 13 })])).toEqual({ price: 13, from: false });
  });

  test("validação do produto", () => {
    expect(menuItemProblem(form())).toBeNull();
    expect(menuItemProblem(form({ name: "  " }))).toMatch(/nome/);
    expect(menuItemProblem(form({ price: "x" }))).toMatch(/preço/i);
    expect(menuItemProblem(form({ price: "", sizes: [{ name: "M", price: "10" }] }))).toBeNull();
    expect(menuItemProblem(form({ sizes: [{ name: "M", price: "10" }, { name: "m", price: "11" }] }))).toMatch(/repetido/);
    expect(menuItemProblem(form({ sizes: [{ name: "", price: "10" }] }))).toMatch(/nome/);
    expect(menuItemProblem(form({ sizes: [{ name: "G", price: "-2" }] }))).toMatch(/inválido/);
    expect(menuItemProblem(form({ is_pizza: false, allow_half: true }))).toMatch(/meio a meio/);
  });

  test("validação do grupo de extras", () => {
    expect(modifierGroupProblem({ name: "Bordas", min_select: 0, max_select: 1 })).toBeNull();
    expect(modifierGroupProblem({ name: "Bordas", min_select: 2, max_select: 1 })).toMatch(/mínimo/);
    expect(modifierGroupProblem({ name: "Bordas", min_select: 0, max_select: 0 })).toMatch(/máximo/);
    expect(modifierGroupProblem({ name: " ", min_select: 0, max_select: 1 })).toMatch(/nome/);
  });

  test("foto fica sempre na pasta da empresa e só aceita imagens até 5 MB", () => {
    expect(menuPhotoPath(C, "Pizza Boa.JPG", 1).startsWith(`${C}/items/1-`)).toBe(true);
    expect(menuPhotoPath(C, "x.JPG", 1).endsWith(".jpg")).toBe(true);
    expect(menuPhotoProblem({ type: "image/png", size: 1000 })).toBeNull();
    expect(menuPhotoProblem({ type: "application/pdf", size: 1000 })).toMatch(/JPG/);
    expect(menuPhotoProblem({ type: "image/jpeg", size: 6 * 1024 * 1024 })).toMatch(/5 MB/);
  });

  test("filtro por categoria, estado e texto (sem acentos), pela ordem", () => {
    const norm = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
    const list = [
      item({ id: "a", name: "Calabresa", category_id: "p", sort_order: 2 }),
      item({ id: "b", name: "Coração", category_id: "p", sort_order: 1 }),
      item({ id: "c", name: "Água", category_id: null, active: false }),
    ];
    expect(filterMenuItems(list, { category: "p", status: "active", search: "" }, norm).map((i) => i.id)).toEqual(["b", "a"]);
    expect(filterMenuItems(list, { category: "none", status: "all", search: "agua" }, norm).map((i) => i.id)).toEqual(["c"]);
    expect(filterMenuItems(list, { category: "all", status: "active", search: "coracao" }, norm).map((i) => i.id)).toEqual(["b"]);
  });
});

describe("Restaurante · Menu — não afeta o sistema atual", () => {
  const base: NavContext = {
    effectiveRole: "manager",
    isSuperAdmin: false,
    companyId: "c1",
    vertical: "cleaning_services",
    enabledModules: ["core", "tasks", "retail_core"],
    employeeHasVehicle: false,
    contextReady: true,
  };
  const group = (ctx: NavContext) => resolveAvailableNavigation(ctx).groups.find((g) => g.id === "restaurante");

  test("módulo desligado por omissão", () => {
    expect(MODULE_CATALOG.restaurant_menu.included).toBe(false);
    expect(DEFAULT_ENABLED_MODULES).not.toContain("restaurant_menu");
  });

  test("sem o módulo, o grupo Restaurante não aparece e Lojas continua igual", () => {
    expect(group(base)).toBeUndefined();
    const lojas = resolveAvailableNavigation(base).groups.find((g) => g.id === "lojas");
    expect(lojas?.items.map((i) => i.to)).toContain("/app/lojas/pdv");
  });

  test("com o módulo, só o Menu aparece (ecrãs ainda não feitos ficam escondidos)", () => {
    const on = { ...base, enabledModules: [...base.enabledModules, "restaurant_menu"] as NavContext["enabledModules"] };
    expect(group(on)?.items.map((i) => i.to)).toEqual(["/app/restaurante/menu"]);
    const all = {
      ...base,
      enabledModules: [...base.enabledModules, "restaurant_menu", "restaurant_orders", "restaurant_kitchen"] as NavContext["enabledModules"],
    };
    // Etapas 2–3: PDV, Pedidos e Cozinha aparecem com os módulos; Mesas/Delivery continuam escondidos.
    expect(group(all)?.items.map((i) => i.to)).toEqual(["/app/restaurante/pdv", "/app/restaurante/pedidos", "/app/restaurante/cozinha", "/app/restaurante/menu"]);
    const delivery = {
      ...all,
      enabledModules: [...all.enabledModules, "restaurant_delivery", "restaurant_couriers", "restaurant_delivery_zones"] as NavContext["enabledModules"],
    };
    expect(group(delivery)?.items.map((i) => i.to)).toEqual([
      "/app/restaurante/pdv",
      "/app/restaurante/pedidos",
      "/app/restaurante/cozinha",
      "/app/restaurante/delivery",
      "/app/restaurante/menu",
      "/app/restaurante/entregadores",
      "/app/restaurante/zonas",
    ]);
  });

  test("rota protegida pelo módulo (menu + ModuleGuard)", () => {
    expect(ROUTE_MODULES.find((r) => r.prefix === "/app/restaurante/menu")?.module).toBe("restaurant_menu");
    const src = readFileSync("src/routes/app.restaurante.menu.tsx", "utf8");
    expect(src).toContain('<ModuleGuard module="restaurant_menu">');
    expect(src).not.toContain("ComingSoon");
  });

  test("SQL só acrescenta tabelas restaurant_* e tem guardas PARAR", () => {
    const sql = readFileSync("docs/sql/restaurante_etapa1_menu_20261230_aplicar.sql", "utf8");
    const code = sql.replace(/--.*$/gm, "");
    expect(code).not.toMatch(/ALTER TABLE public\.(?!restaurant_|%I)/);
    expect(code).not.toMatch(/DROP /);
    expect(code).not.toMatch(/retail_/);
    expect(sql).toContain("PARAR: a Etapa 1 do Restaurante já foi aplicada");
    expect(sql).toContain('PARAR: falta criar o bucket "restaurant-menu"');
    const undo = readFileSync("docs/sql/restaurante_etapa1_menu_20261230_desfazer.sql", "utf8");
    expect(undo).toContain("PARAR: já existem produtos ou categorias");
  });
});
