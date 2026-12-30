/**
 * Restaurante · Etapa 4 (30/12/2026) — zonas de entrega e entregadores.
 * Regras puras, testadas em tests/restaurant-delivery.test.ts.
 * A taxa e o pedido mínimo da zona são aplicados de novo no banco
 * (restaurant_order_create); aqui é só pré-visualização e ajuda ao operador.
 */
import type { OrderChannel, OrderStatus } from "./pos";

export type DeliveryZone = {
  id: string;
  company_id: string;
  name: string;
  fee: number;
  min_order: number;
  eta_minutes: number | null;
  postal_prefixes: string[];
  sort_order: number;
  active: boolean;
};

export type Courier = {
  id: string;
  company_id: string;
  name: string;
  phone: string | null;
  vehicle: string | null;
  active: boolean;
};

/** Código postal normalizado para comparar: maiúsculas, sem espaços. */
export function normalizePostal(s: string | null | undefined): string {
  return String(s ?? "").toUpperCase().replace(/\s+/g, "");
}

/** "1000, 1050-  2790-0" → ["1000","1050-","2790-0"] (sem repetidos nem vazios). */
export function parsePrefixes(raw: string): string[] {
  const out: string[] = [];
  for (const p of raw.split(/[,;\n]+/)) {
    const n = normalizePostal(p);
    if (n && !out.includes(n)) out.push(n);
  }
  return out;
}

/** Zona ativa cujo prefixo mais comprido coincide com o código postal; null se nenhuma. */
export function zoneForPostal(zones: DeliveryZone[], postal: string): DeliveryZone | null {
  const code = normalizePostal(postal);
  if (!code) return null;
  let best: { zone: DeliveryZone; len: number } | null = null;
  for (const z of zones) {
    if (!z.active) continue;
    for (const p of z.postal_prefixes ?? []) {
      const pref = normalizePostal(p);
      if (pref && code.startsWith(pref) && (!best || pref.length > best.len)) best = { zone: z, len: pref.length };
    }
  }
  return best?.zone ?? null;
}

export function activeZones(zones: DeliveryZone[]): DeliveryZone[] {
  return zones.filter((z) => z.active).sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name));
}

/** Falta para o pedido mínimo da zona (0 se já chega). */
export function minOrderShortfall(zone: Pick<DeliveryZone, "min_order"> | null, subtotalAfterDiscount: number): number {
  if (!zone) return 0;
  return Math.max(0, Math.round((Number(zone.min_order) - subtotalAfterDiscount) * 100) / 100);
}

export function zoneProblem(z: { name: string; fee: number | null; min_order: number | null; eta: string }): string | null {
  if (!z.name.trim()) return "Indique o nome da zona.";
  if (z.name.trim().length > 80) return "O nome pode ter no máximo 80 caracteres.";
  if (z.fee === null) return "Indique uma taxa válida (ex.: 2,50).";
  if (z.min_order === null) return "Indique um pedido mínimo válido (0 se não houver).";
  if (z.eta.trim() && !/^\d+$/.test(z.eta.trim())) return "O tempo estimado é em minutos (só números).";
  const eta = Number(z.eta);
  if (z.eta.trim() && (eta < 1 || eta > 600)) return "O tempo estimado tem de estar entre 1 e 600 minutos.";
  return null;
}

export function courierProblem(c: { name: string; phone: string; vehicle: string }): string | null {
  if (!c.name.trim()) return "Indique o nome do entregador.";
  if (c.name.trim().length > 80) return "O nome pode ter no máximo 80 caracteres.";
  if (c.phone.length > 40) return "Telefone demasiado longo.";
  if (c.vehicle.length > 60) return "Veículo: no máximo 60 caracteres.";
  return null;
}

type OrderLike = {
  id: string;
  channel: OrderChannel;
  status: OrderStatus;
  courier_id?: string | null;
  created_at: string;
  delivered_at?: string | null;
};

/** Quadro do delivery: a preparar / prontos para sair / em rota / entregues (últimas 24 h já vêm do pedido). */
export function deliveryBoard<T extends OrderLike>(orders: T[]) {
  const ent = orders.filter((o) => o.channel === "entrega");
  const byTime = (a: T, b: T) => a.created_at.localeCompare(b.created_at);
  return {
    preparing: ent.filter((o) => o.status === "novo" || o.status === "em_preparo").sort(byTime),
    ready: ent.filter((o) => o.status === "pronto").sort(byTime),
    onRoute: ent.filter((o) => o.status === "saiu").sort(byTime),
    delivered: ent
      .filter((o) => o.status === "entregue")
      .sort((a, b) => (b.delivered_at ?? b.created_at).localeCompare(a.delivered_at ?? a.created_at)),
  };
}

/** Minutos entre a saída e a entrega (null se faltar uma das horas). */
export function deliveryMinutes(dispatchedAt: string | null | undefined, deliveredAt: string | null | undefined): number | null {
  if (!dispatchedAt || !deliveredAt) return null;
  const d = (Date.parse(deliveredAt) - Date.parse(dispatchedAt)) / 60000;
  return Number.isFinite(d) && d >= 0 ? Math.round(d) : null;
}

/** Ligação para abrir a morada no mapa do telemóvel do entregador. */
export function mapsUrl(address: string, postal?: string | null): string {
  const q = [address, postal].filter(Boolean).join(", ");
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}
