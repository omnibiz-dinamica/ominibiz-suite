import { describe, test, expect } from "bun:test";
import { readFileSync } from "node:fs";
import {
  activeZones,
  courierProblem,
  deliveryBoard,
  deliveryMinutes,
  mapsUrl,
  minOrderShortfall,
  normalizePostal,
  parsePrefixes,
  zoneForPostal,
  zoneProblem,
  type DeliveryZone,
} from "@/lib/restaurant/delivery";
import { buildReceiptHtml } from "@/lib/restaurant/receipt";
import { ROUTE_MODULES } from "@/lib/locale";

const z = (id: string, prefixes: string[], o: Partial<DeliveryZone> = {}): DeliveryZone => ({
  id, company_id: "c", name: id, fee: 2.5, min_order: 0, eta_minutes: 30, postal_prefixes: prefixes, sort_order: 0, active: true, ...o,
});

describe("Restaurante · Zonas de entrega", () => {
  test("códigos postais: normalizar e ler a lista", () => {
    expect(normalizePostal(" 1000 - 001 ")).toBe("1000-001");
    expect(parsePrefixes("1000, 1050-;\n 2790-0, 1000 ,,")).toEqual(["1000", "1050-", "2790-0"]);
  });
  test("zona pelo código postal: prefixo mais comprido ganha; zonas inativas ignoradas", () => {
    const zones = [z("Lisboa", ["1"]), z("Centro", ["1000", "1050"]), z("Baixa", ["1100-1"]), z("Velha", ["1100"], { active: false })];
    expect(zoneForPostal(zones, "1000-001")?.id).toBe("Centro");
    expect(zoneForPostal(zones, "1100-148")?.id).toBe("Baixa");
    expect(zoneForPostal(zones, "1100-200")?.id).toBe("Lisboa");
    expect(zoneForPostal(zones, "2790-001")).toBeNull();
    expect(zoneForPostal(zones, "")).toBeNull();
  });
  test("pedido mínimo e zonas ativas por ordem", () => {
    expect(minOrderShortfall({ min_order: 15 }, 13)).toBe(2);
    expect(minOrderShortfall({ min_order: 15 }, 26)).toBe(0);
    expect(minOrderShortfall(null, 1)).toBe(0);
    expect(activeZones([z("b", [], { sort_order: 2 }), z("a", [], { sort_order: 1 }), z("x", [], { active: false })]).map((i) => i.id)).toEqual(["a", "b"]);
  });
  test("validações de zona e entregador", () => {
    expect(zoneProblem({ name: "Centro", fee: 2.5, min_order: 0, eta: "30" })).toBeNull();
    expect(zoneProblem({ name: "", fee: 2.5, min_order: 0, eta: "" })).toMatch(/nome/);
    expect(zoneProblem({ name: "A", fee: null, min_order: 0, eta: "" })).toMatch(/taxa/);
    expect(zoneProblem({ name: "A", fee: 1, min_order: 0, eta: "abc" })).toMatch(/minutos/);
    expect(zoneProblem({ name: "A", fee: 1, min_order: 0, eta: "700" })).toMatch(/600/);
    expect(courierProblem({ name: "João", phone: "", vehicle: "" })).toBeNull();
    expect(courierProblem({ name: " ", phone: "", vehicle: "" })).toMatch(/nome/);
  });
});

describe("Restaurante · Delivery", () => {
  test("quadro: só entregas, separadas por fase", () => {
    const o = (id: string, channel: string, status: string, created_at = "2026-12-30T10:00:00Z", delivered_at: string | null = null) =>
      ({ id, channel, status, created_at, delivered_at }) as never;
    const b = deliveryBoard([
      o("a", "entrega", "novo"), o("b", "entrega", "pronto"), o("c", "entrega", "saiu"),
      o("d", "entrega", "entregue", "2026-12-30T09:00:00Z", "2026-12-30T09:40:00Z"),
      o("e", "entrega", "entregue", "2026-12-30T09:10:00Z", "2026-12-30T10:00:00Z"),
      o("f", "balcao", "pronto"), o("g", "entrega", "cancelado"),
    ]);
    expect(b.preparing.map((i: { id: string }) => i.id)).toEqual(["a"]);
    expect(b.ready.map((i: { id: string }) => i.id)).toEqual(["b"]);
    expect(b.onRoute.map((i: { id: string }) => i.id)).toEqual(["c"]);
    expect(b.delivered.map((i: { id: string }) => i.id)).toEqual(["e", "d"]);
  });
  test("tempo de entrega e ligação do mapa", () => {
    expect(deliveryMinutes("2026-12-30T10:00:00Z", "2026-12-30T10:23:40Z")).toBe(24);
    expect(deliveryMinutes(null, "2026-12-30T10:00:00Z")).toBeNull();
    expect(mapsUrl("Rua A, 1", "1000-001")).toBe("https://www.google.com/maps/search/?api=1&query=Rua%20A%2C%201%2C%201000-001");
  });
  test("talão mostra zona, código postal e entregador", () => {
    const h = buildReceiptHtml({
      kind: "cliente", companyName: "X", money: (n) => String(n), locale: "pt-PT", items: [],
      order: {
        number: 1, channel: "entrega", created_at: "2026-12-30T10:00:00Z", customer_name: null, customer_phone: "9",
        delivery_address: "Rua 1", notes: null, subtotal: 10, discount: 0, delivery_fee: 2.5, total: 12.5,
        payment_status: "a_pagar", payment_method: null, paid_amount: null, change_amount: null,
        zone_name: "Centro", delivery_postal_code: "1000-001", courier_name: "João",
      },
    });
    for (const t of ["Rua 1 · 1000-001", "Zona: Centro", "Entregador: João"]) expect(h).toContain(t);
  });
  test("rotas protegidas e ecrãs construídos (sem 'Em breve')", () => {
    const expected: Record<string, string> = {
      "/app/restaurante/delivery": "restaurant_delivery",
      "/app/restaurante/entregadores": "restaurant_couriers",
      "/app/restaurante/zonas": "restaurant_delivery_zones",
    };
    for (const [prefix, module] of Object.entries(expected)) {
      expect(ROUTE_MODULES.find((r) => r.prefix === prefix)?.module).toBe(module as never);
      const file = `src/routes/app.restaurante.${prefix.split("/").pop()}.tsx`;
      const src = readFileSync(file, "utf8");
      expect(src).toContain(`<ModuleGuard module="${module}">`);
      expect(src).not.toContain("ComingSoon");
    }
  });
  test("Delivery: receber no próprio quadro e texto para entregas sem horas (teste real 30/12)", () => {
    const src = readFileSync("src/routes/app.restaurante.delivery.tsx", "utf8");
    expect(src).toContain("<PayDialog");
    expect(src).toContain("Entregue (sem horas registadas)");
    expect(readFileSync("src/routes/app.restaurante.pedidos.tsx", "utf8")).toContain('from "@/components/restaurant/PayDialog"');
    expect(readFileSync("src/components/restaurant/PayDialog.tsx", "utf8")).toContain("export function PayDialog");
  });
  test("SQL da Etapa 4: guardas, cópia da função e desfazer protegido", () => {
    const sql = readFileSync("docs/sql/restaurante_etapa4_entregas_20261230_aplicar.sql", "utf8");
    const code = sql.replace(/--.*$/gm, "");
    expect(code).not.toMatch(/retail_/);
    expect(code).not.toMatch(/ALTER TABLE public\.(?!restaurant_|%I)/);
    expect(sql).toContain("PARAR: a Etapa 4 do Restaurante já foi aplicada");
    expect(sql).toContain("de2686f88b6345138009672549837504");
    expect(sql).toContain("restaurante_etapa4_20261230_create");
    const undo = readFileSync("docs/sql/restaurante_etapa4_entregas_20261230_desfazer.sql", "utf8");
    expect(undo).toContain("PARAR: já existem zonas, entregadores ou pedidos que os usam");
    expect(undo).toContain("EXECUTE v_def");
  });
});
