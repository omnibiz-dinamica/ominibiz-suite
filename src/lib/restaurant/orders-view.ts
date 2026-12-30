/** Restaurante · Etapa 2 — regras puras do ecrã Pedidos (30/12/2026). */
import type { OrderStatus } from "./pos";

type OrderLike = {
  status: OrderStatus;
  payment_status: "pago" | "a_pagar";
  total: number;
  created_by: string | null;
  created_at: string;
};

export type OrdersFilter = "em_curso" | "concluidos" | "cancelados" | "todos";

const OPEN: OrderStatus[] = ["novo", "em_preparo", "pronto", "saiu"];
const ORDER: Record<OrderStatus, number> = { novo: 0, em_preparo: 1, pronto: 2, saiu: 3, entregue: 4, cancelado: 5 };

/** Em curso: mais antigos primeiro (fila da cozinha). Restantes: mais recentes primeiro. */
export function filterOrders<T extends OrderLike>(orders: T[], f: OrdersFilter): T[] {
  const list =
    f === "em_curso"
      ? orders.filter((o) => OPEN.includes(o.status))
      : f === "concluidos"
        ? orders.filter((o) => o.status === "entregue")
        : f === "cancelados"
          ? orders.filter((o) => o.status === "cancelado")
          : orders;
  const asc = f === "em_curso";
  return [...list].sort((a, b) => {
    const t = a.created_at.localeCompare(b.created_at);
    return asc ? t : -t || ORDER[a.status] - ORDER[b.status];
  });
}

export function ordersSummary(orders: OrderLike[]) {
  const live = orders.filter((o) => o.status !== "cancelado");
  const round = (n: number) => Math.round(n * 100) / 100;
  return {
    count: live.length,
    open: orders.filter((o) => OPEN.includes(o.status)).length,
    delivered: orders.filter((o) => o.status === "entregue").length,
    cancelled: orders.filter((o) => o.status === "cancelado").length,
    paidTotal: round(live.filter((o) => o.payment_status === "pago").reduce((s, o) => s + Number(o.total), 0)),
    unpaidTotal: round(live.filter((o) => o.payment_status === "a_pagar").reduce((s, o) => s + Number(o.total), 0)),
  };
}

/** Mesma regra do banco: gestor cancela até entregar; funcionário só o seu pedido "novo". */
export function canCancelOrder(o: OrderLike, who: { isManager: boolean; userId: string | null }): boolean {
  if (o.status === "cancelado" || o.status === "entregue") return false;
  return who.isManager || (o.status === "novo" && !!who.userId && o.created_by === who.userId);
}

export function nextStatusLabel(next: OrderStatus, channel?: string): string {
  if (next === "entregue" && channel === "mesa") return "Servido";
  switch (next) {
    case "em_preparo":
      return "Iniciar preparo";
    case "pronto":
      return "Marcar pronto";
    case "saiu":
      return "Saiu para entrega";
    case "entregue":
      return "Entregue";
    default:
      return next;
  }
}
