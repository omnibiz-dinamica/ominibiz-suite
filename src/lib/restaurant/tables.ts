/**
 * Restaurante · Etapa 5 (30/12/2026) — mesas e conta da mesa.
 * Regras puras, testadas em tests/restaurant-tables.test.ts. O banco repete as
 * regras críticas (restaurant_table_open / restaurant_table_close).
 */
import type { OrderStatus, PaymentMethod } from "./pos";

export type RestaurantTable = {
  id: string;
  company_id: string;
  name: string;
  seats: number | null;
  area: string | null;
  sort_order: number;
  active: boolean;
};

export type TableSession = {
  id: string;
  company_id: string;
  table_id: string;
  table_name: string;
  guests: number | null;
  customer_name: string | null;
  status: "aberta" | "fechada";
  opened_at: string;
  closed_at: string | null;
  total: number | null;
  paid_total: number | null;
  change_amount: number | null;
};

type OrderLike = {
  id: string;
  status: OrderStatus;
  payment_status: "pago" | "a_pagar";
  total: number;
  table_session_id?: string | null;
};

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Conta da mesa: total por pagar (sem cancelados), rondas por servir e já servidas. */
export function billFor<T extends OrderLike>(orders: T[], sessionId: string) {
  const mine = orders.filter((o) => o.table_session_id === sessionId);
  const live = mine.filter((o) => o.status !== "cancelado");
  return {
    orders: mine,
    total: r2(live.filter((o) => o.payment_status === "a_pagar").reduce((s, o) => s + Number(o.total), 0)),
    pending: live.filter((o) => o.status === "novo" || o.status === "em_preparo" || o.status === "pronto").length,
    served: live.filter((o) => o.status === "entregue").length,
  };
}

/** Divide o total em N partes iguais ao cêntimo (as primeiras levam o cêntimo a mais). */
export function splitEqual(total: number, people: number): number[] {
  const n = Math.max(1, Math.min(99, Math.floor(people)));
  const cents = Math.round(total * 100);
  const base = Math.floor(cents / n);
  const extra = cents - base * n;
  return Array.from({ length: n }, (_, i) => (base + (i < extra ? 1 : 0)) / 100);
}

export type BillPayment = { method: PaymentMethod; amount: number };

/** Mesmas regras do banco: soma ≥ total e troco só até ao que foi pago em dinheiro. */
export function paymentsSummary(total: number, payments: BillPayment[]) {
  const valid = payments.filter((p) => Number.isFinite(p.amount) && p.amount > 0);
  const paid = r2(valid.reduce((s, p) => s + p.amount, 0));
  const cash = r2(valid.filter((p) => p.method === "dinheiro").reduce((s, p) => s + p.amount, 0));
  const missing = r2(Math.max(0, total - paid));
  const change = r2(Math.max(0, paid - total));
  let problem: string | null = null;
  if (payments.some((p) => !Number.isFinite(p.amount) || p.amount <= 0)) problem = "Há um pagamento com valor inválido.";
  else if (missing > 0) problem = "missing";
  else if (change > cash) problem = "Só há troco em dinheiro: os outros pagamentos passam o total.";
  return { paid, cash, missing, change, problem };
}

/** Estado de cada mesa para o mapa (livre / ocupada com a conta aberta). */
export function tableTiles(tables: RestaurantTable[], sessions: TableSession[]) {
  return tables
    .filter((t) => t.active)
    .sort((a, b) => (a.area ?? "").localeCompare(b.area ?? "") || a.sort_order - b.sort_order || a.name.localeCompare(b.name, undefined, { numeric: true }))
    .map((t) => ({ table: t, session: sessions.find((s) => s.table_id === t.id && s.status === "aberta") ?? null }));
}

export function tableProblem(t: { name: string; seats: string }): string | null {
  if (!t.name.trim()) return "Indique o nome da mesa (ex.: Mesa 1).";
  if (t.name.trim().length > 40) return "O nome pode ter no máximo 40 caracteres.";
  if (t.seats.trim() && (!/^\d+$/.test(t.seats.trim()) || Number(t.seats) < 1 || Number(t.seats) > 99)) return "Lugares: um número de 1 a 99.";
  return null;
}

/* ------------------------------------------------------- gerar várias mesas de uma vez */
export const MAX_BULK_TABLES = 100;

/** Próximo número livre para "<prefixo> N" (ex.: Mesa 1..Mesa 12 → 13). */
export function nextTableNumber(existing: string[], prefix = "Mesa"): number {
  const re = new RegExp(`^${prefix.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s+(\\d+)$`, "i");
  return Math.max(0, ...existing.map((n) => Number(re.exec(n.trim())?.[1] ?? 0))) + 1;
}

/**
 * Nomes "<prefixo> <início>" … para N mesas. Os nomes que já existem (sem
 * diferenciar maiúsculas) são saltados e devolvidos em `skipped`, para nunca
 * duplicar (o banco também tem índice único por empresa e nome).
 */
export function bulkTableNames(o: { prefix: string; start: number; count: number; existing: string[] }) {
  const taken = new Set(o.existing.map((n) => n.trim().toLowerCase()));
  const names: string[] = [];
  const skipped: string[] = [];
  for (let i = 0; i < o.count; i++) {
    const name = `${o.prefix.trim()} ${o.start + i}`;
    (taken.has(name.toLowerCase()) ? skipped : names).push(name);
  }
  return { names, skipped };
}

export function bulkTablesProblem(f: { prefix: string; start: string; count: string; seats: string }): string | null {
  const isInt = (s: string) => /^\d+$/.test(s.trim());
  if (!f.prefix.trim()) return "Indique o nome base (ex.: Mesa).";
  if (f.prefix.trim().length > 30) return "O nome base pode ter no máximo 30 caracteres.";
  if (!isInt(f.count) || Number(f.count) < 1 || Number(f.count) > MAX_BULK_TABLES) return `Quantidade: um número de 1 a ${MAX_BULK_TABLES}.`;
  if (!isInt(f.start) || Number(f.start) < 1 || Number(f.start) > 9999) return "Começar em: um número de 1 a 9999.";
  if (f.seats.trim() && (!isInt(f.seats) || Number(f.seats) < 1 || Number(f.seats) > 99)) return "Lugares: um número de 1 a 99.";
  return null;
}
