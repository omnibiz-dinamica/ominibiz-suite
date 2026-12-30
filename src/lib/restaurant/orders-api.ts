/**
 * Restaurante · Etapa 2 — pedidos (30/12/2026).
 * Leitura por RLS; toda a escrita passa pelos RPCs restaurant_order_* (SECURITY DEFINER).
 */
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { mdb } from "./menu-api";
import type { CartLine, OrderChannel, OrderStatus, PaymentMethod } from "./pos";
import { toRpcItems } from "./pos";
import type { Courier, DeliveryZone } from "./delivery";
import type { BillPayment, RestaurantTable, TableSession } from "./tables";
import { isModuleEnabled, type ModuleKey } from "@/lib/locale";

export const ORDERS_QK = "restaurant-orders";

export type RestaurantOrder = {
  id: string;
  company_id: string;
  day: string;
  number: number;
  channel: OrderChannel;
  status: OrderStatus;
  customer_name: string | null;
  customer_phone: string | null;
  delivery_address: string | null;
  notes: string | null;
  subtotal: number;
  discount: number;
  delivery_fee: number;
  total: number;
  payment_status: "pago" | "a_pagar";
  payment_method: PaymentMethod | null;
  paid_amount: number | null;
  change_amount: number | null;
  cancel_reason: string | null;
  created_by: string | null;
  created_at: string;
  // Etapa 4 (podem não existir antes do SQL da Etapa 4)
  zone_id?: string | null;
  zone_name?: string | null;
  delivery_postal_code?: string | null;
  courier_id?: string | null;
  courier_name?: string | null;
  dispatched_at?: string | null;
  delivered_at?: string | null;
  // Etapa 5
  table_session_id?: string | null;
  table_name?: string | null;
};

export type RestaurantOrderItem = {
  id: string;
  order_id: string;
  position: number;
  name: string;
  size_name: string | null;
  half_name: string | null;
  modifiers: { name: string; group?: string; price?: number }[];
  notes: string | null;
  quantity: number;
  unit_price: number;
  line_total: number;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const rpc = (fn: string, args: Record<string, unknown>) => (supabase.rpc as any)(fn, args);

async function call<T = Record<string, unknown>>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await rpc(fn, args);
  if (error) throw error;
  return data as T;
}

export type CreateOrderInput = {
  companyId: string;
  lines: CartLine[];
  order: {
    channel: OrderChannel;
    customer_name?: string;
    customer_phone?: string;
    delivery_address?: string;
    notes?: string;
    discount?: number;
    delivery_fee?: number;
    zone_id?: string;
    delivery_postal_code?: string;
    table_session_id?: string;
  };
  payment: { method: PaymentMethod; amount: number } | null;
  idempotencyKey: string;
};

export function createOrder(i: CreateOrderInput) {
  return call<{ order_id: string; number: number; total: number; change: number | null; idempotent_replay: boolean }>(
    "restaurant_order_create",
    {
      _company_id: i.companyId,
      _items: toRpcItems(i.lines),
      _order: i.order,
      _payment: i.payment,
      _idempotency_key: i.idempotencyKey,
    },
  );
}

export const setOrderStatus = (orderId: string, status: OrderStatus) =>
  call("restaurant_order_set_status", { _order_id: orderId, _status: status });
export const payOrder = (orderId: string, payment: { method: PaymentMethod; amount: number }) =>
  call<{ change: number | null }>("restaurant_order_pay", { _order_id: orderId, _payment: payment });
export const cancelOrder = (orderId: string, reason: string) =>
  call<{ was_paid: boolean }>("restaurant_order_cancel", { _order_id: orderId, _reason: reason });

/** Pedidos das últimas 24 h e todos os que ainda não terminaram. Atualiza a cada 15 s. */
export function useRecentOrders() {
  const { currentCompanyId } = useAuth();
  return useQuery({
    queryKey: [ORDERS_QK, "recent", currentCompanyId],
    enabled: !!currentCompanyId,
    refetchInterval: 15_000,
    queryFn: async () => {
      const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
      const { data, error } = await mdb("restaurant_orders")
        .select("*")
        .eq("company_id", currentCompanyId!)
        .or(`created_at.gte.${since},status.in.(novo,em_preparo,pronto,saiu)`)
        .order("created_at", { ascending: false })
        .limit(300);
      if (error) throw error;
      return (data ?? []) as RestaurantOrder[];
    },
  });
}

export function useOrderItems(orderIds: string[]) {
  const { currentCompanyId } = useAuth();
  const key = [...orderIds].sort().join(",");
  return useQuery({
    queryKey: [ORDERS_QK, "items", currentCompanyId, key],
    enabled: !!currentCompanyId && orderIds.length > 0,
    queryFn: async () => {
      const { data, error } = await mdb("restaurant_order_items")
        .select("*")
        .eq("company_id", currentCompanyId!)
        .in("order_id", orderIds)
        .order("position", { ascending: true });
      if (error) throw error;
      return (data ?? []) as RestaurantOrderItem[];
    },
  });
}

/** Mensagens claras para erros dos pedidos. */
export function orderErrorMessage(err: unknown): string {
  const e = err as { code?: string; message?: string } | null;
  if (!e) return "Erro desconhecido";
  if (/restaurant_order/.test(e.message ?? "") && /does not exist|Could not find/.test(e.message ?? ""))
    return "Os pedidos ainda não foram ativados no banco de dados (falta aplicar o SQL da Etapa 2).";
  return e.message || "Erro ao gravar";
}

/* ------------------------------------------------------------------ Etapa 4: zonas e entregadores */

export const useDeliveryZones = () => useCompanyTable<DeliveryZone>("restaurant_delivery_zones", ["sort_order", "name"]);
export const useCouriers = () => useCompanyTable<Courier>("restaurant_couriers", ["name"]);

function useCompanyTable<T>(table: string, order: string[]) {
  const { currentCompanyId } = useAuth();
  return useQuery({
    queryKey: [ORDERS_QK, table, currentCompanyId],
    enabled: !!currentCompanyId,
    queryFn: async () => {
      let q = mdb(table).select("*").eq("company_id", currentCompanyId!);
      for (const c of order) q = q.order(c, { ascending: true });
      const { data, error } = await q;
      // Tabela ainda não criada (SQL da Etapa 4 por aplicar) ou módulo desligado: lista vazia.
      if (error) {
        if (/does not exist|Could not find/.test(error.message ?? "")) return [] as T[];
        throw error;
      }
      return (data ?? []) as T[];
    },
  });
}

export const assignCourier = (orderId: string, courierId: string | null) =>
  call<{ courier?: string }>("restaurant_order_assign_courier", { _order_id: orderId, _courier_id: courierId });

/** Módulos ligados na empresa atual (mesma leitura/cache do ModuleGuard). */
export function useCompanyModuleCheck() {
  const { currentCompanyId } = useAuth();
  const { data } = useQuery({
    queryKey: ["module-guard-company", currentCompanyId],
    enabled: !!currentCompanyId,
    queryFn: async () => {
      const { data } = await mdb("companies").select("id, enabled_modules").eq("id", currentCompanyId!).maybeSingle();
      return data as { id: string; enabled_modules?: string[] | null } | null;
    },
  });
  return (m: ModuleKey) => isModuleEnabled(data?.enabled_modules ?? [], m);
}

/* ------------------------------------------------------------------ Etapa 5: mesas */
export const useTables = () => useCompanyTable<RestaurantTable>("restaurant_tables", ["sort_order", "name"]);

/** Contas de mesa abertas (e as fechadas nas últimas 24 h, para histórico). Atualiza a cada 15 s. */
export function useTableSessions() {
  const { currentCompanyId } = useAuth();
  return useQuery({
    queryKey: [ORDERS_QK, "restaurant_table_sessions", currentCompanyId],
    enabled: !!currentCompanyId,
    refetchInterval: 15_000,
    queryFn: async () => {
      const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
      const { data, error } = await mdb("restaurant_table_sessions")
        .select("*")
        .eq("company_id", currentCompanyId!)
        .or(`status.eq.aberta,closed_at.gte.${since}`)
        .order("opened_at", { ascending: false });
      if (error) {
        if (/does not exist|Could not find/.test(error.message ?? "")) return [] as TableSession[];
        throw error;
      }
      return (data ?? []) as TableSession[];
    },
  });
}

export const openTable = (tableId: string, guests: number | null, customerName: string) =>
  call<{ session_id: string; already_open: boolean }>("restaurant_table_open", {
    _table_id: tableId,
    _guests: guests,
    _customer_name: customerName || null,
  });

export const closeTable = (sessionId: string, payments: BillPayment[]) =>
  call<{ total: number; paid: number; change: number; already_closed?: boolean }>("restaurant_table_close", {
    _session_id: sessionId,
    _payments: payments,
  });

/** Todas as rondas das contas indicadas (mesmo as servidas há mais de 24 h). */
export function useSessionOrders(sessionIds: string[]) {
  const { currentCompanyId } = useAuth();
  const key = [...sessionIds].sort().join(",");
  return useQuery({
    queryKey: [ORDERS_QK, "session-orders", currentCompanyId, key],
    enabled: !!currentCompanyId && sessionIds.length > 0,
    refetchInterval: 15_000,
    queryFn: async () => {
      const { data, error } = await mdb("restaurant_orders")
        .select("*")
        .eq("company_id", currentCompanyId!)
        .in("table_session_id", sessionIds)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data ?? []) as RestaurantOrder[];
    },
  });
}

/** Erros da gestão de mesas com texto claro. */
export function tableErrorMessage(err: unknown): string {
  const e = err as { code?: string; message?: string } | null;
  if (e?.code === "23505") return "Já existe uma mesa com esse nome.";
  if (e?.code === "23503") return "Esta mesa tem contas no histórico. Desative-a em vez de excluir.";
  if (/restaurant_table/.test(e?.message ?? "") && /does not exist|Could not find/.test(e?.message ?? ""))
    return "As mesas ainda não foram ativadas no banco de dados (falta aplicar o SQL da Etapa 5).";
  return orderErrorMessage(err);
}
