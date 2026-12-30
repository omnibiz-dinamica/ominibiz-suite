/**
 * Restaurante · Etapa 3 (30/12/2026) — Ecrã da cozinha (KDS).
 * Regras puras: fila, tempo de espera e alerta de pedido novo.
 * Testadas em tests/restaurant-kitchen.test.ts. Não há SQL novo: a cozinha usa
 * os pedidos e o RPC restaurant_order_set_status da Etapa 2.
 */
import type { OrderStatus } from "./pos";

type OrderLike = { id: string; status: OrderStatus; created_at: string };

export type Urgency = "ok" | "atencao" | "atraso";

/** Minutos até "atenção" e até "atraso" (padrão de uma pizzaria). */
export const KITCHEN_WARN_MIN = 10;
export const KITCHEN_LATE_MIN = 20;

/** Pedidos que a cozinha ainda tem de fazer: novos e em preparo, por ordem de chegada. */
export function kitchenQueue<T extends OrderLike>(orders: T[]): T[] {
  return orders
    .filter((o) => o.status === "novo" || o.status === "em_preparo")
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
}

/** Minutos inteiros desde a criação (nunca negativo). */
export function elapsedMinutes(createdAt: string, now: number): number {
  const t = Date.parse(createdAt);
  if (!Number.isFinite(t)) return 0;
  return Math.max(0, Math.floor((now - t) / 60000));
}

export function urgencyFor(minutes: number): Urgency {
  if (minutes >= KITCHEN_LATE_MIN) return "atraso";
  if (minutes >= KITCHEN_WARN_MIN) return "atencao";
  return "ok";
}

/** "4 min", "1 h 05". */
export function formatElapsed(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  return `${h} h ${String(minutes % 60).padStart(2, "0")}`;
}

/**
 * Pedidos "novo" que apareceram desde a última leitura (para o aviso sonoro).
 * Na primeira leitura (prev = null) não avisa, para não tocar ao abrir o ecrã.
 */
export function newOrderIds(prev: Set<string> | null, next: OrderLike[]): string[] {
  if (prev === null) return [];
  return next.filter((o) => o.status === "novo" && !prev.has(o.id)).map((o) => o.id);
}
