import { useMemo, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Bike, ChefHat, Loader2, MapPin, Phone, Printer, ShoppingBag, Store, X } from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { ModuleGuard } from "@/components/ModuleGuard";
import { StateBox } from "@/components/retail/RetailShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, ModalBody } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth";
import { formatMoney, useRetailCompany } from "@/lib/retail";
import { parseMoney } from "@/lib/restaurant/menu";
import {
  ORDERS_QK,
  cancelOrder,
  orderErrorMessage,
  payOrder,
  setOrderStatus,
  useOrderItems,
  useCompanyModuleCheck,
  useCouriers,
  useRecentOrders,
  type RestaurantOrder,
} from "@/lib/restaurant/orders-api";
import { CourierSelect } from "@/components/restaurant/CourierSelect";
import {
  CHANNEL_LABEL,
  PAYMENT_LABEL,
  STATUS_LABEL,
  changeFor,
  nextStatus,
  paymentMethodsFor,
  quickCashAmounts,
  type OrderStatus,
  type PaymentMethod,
} from "@/lib/restaurant/pos";
import { canCancelOrder, filterOrders, nextStatusLabel, ordersSummary, type OrdersFilter } from "@/lib/restaurant/orders-view";
import { printOrder } from "@/lib/restaurant/print";
import type { ReceiptKind } from "@/lib/restaurant/receipt";

const MANAGER_ROLES = new Set(["manager", "owner", "super_admin"]);
const CHANNEL_ICON = { balcao: Store, levar: ShoppingBag, entrega: Bike } as const;
const STATUS_STYLE: Record<OrderStatus, string> = {
  novo: "bg-amber-100 text-amber-900 border-amber-200",
  em_preparo: "bg-sky-100 text-sky-900 border-sky-200",
  pronto: "bg-primary/20 text-foreground border-primary/40",
  saiu: "bg-violet-100 text-violet-900 border-violet-200",
  entregue: "bg-muted text-muted-foreground border-border",
  cancelado: "bg-destructive/10 text-destructive border-destructive/30",
};

export const Route = createFileRoute("/app/restaurante/pedidos")({
  head: () => ({
    meta: [
      { title: "Pedidos · Restaurante · OmniBiz" },
      { name: "description", content: "Pedidos do restaurante: estados, pagamentos e cancelamentos." },
    ],
  }),
  component: () => (
    <RoleGuard allow={["manager", "owner", "super_admin", "employee"]}>
      <ModuleGuard module="restaurant_orders">
        <OrdersPage />
      </ModuleGuard>
    </RoleGuard>
  ),
});

function OrdersPage() {
  const { effectiveRole, user, currentCompanyId } = useAuth();
  const isManager = !!effectiveRole && MANAGER_ROLES.has(effectiveRole);
  const company = useRetailCompany();
  const money = (n: number) => formatMoney(n, company.locale, company.currency);
  const qc = useQueryClient();
  const orders = useRecentOrders();
  const couriers = useCouriers();
  const hasModule = useCompanyModuleCheck();
  const withCouriers = hasModule("restaurant_couriers");
  const [filter, setFilter] = useState<OrdersFilter>("em_curso");
  const [paying, setPaying] = useState<RestaurantOrder | null>(null);
  const [cancelling, setCancelling] = useState<RestaurantOrder | null>(null);

  const list = useMemo(() => filterOrders(orders.data ?? [], filter), [orders.data, filter]);
  const items = useOrderItems(list.map((o) => o.id));
  const summary = ordersSummary(orders.data ?? []);
  const invalidate = () => qc.invalidateQueries({ queryKey: [ORDERS_QK] });

  const advance = useMutation({
    mutationFn: ({ o, to }: { o: RestaurantOrder; to: OrderStatus }) => setOrderStatus(o.id, to),
    onSuccess: invalidate,
    onError: (e) => {
      toast.error(orderErrorMessage(e));
      invalidate();
    },
  });

  const print = async (o: RestaurantOrder, kind: ReceiptKind) => {
    try {
      await printOrder({ orderId: o.id, companyId: currentCompanyId!, kind, money, locale: company.locale });
    } catch (e) {
      toast.error(orderErrorMessage(e));
    }
  };

  const filters: { id: OrdersFilter; label: string; n: number }[] = [
    { id: "em_curso", label: "Em curso", n: summary.open },
    { id: "concluidos", label: "Entregues", n: summary.delivered },
    { id: "cancelados", label: "Cancelados", n: summary.cancelled },
    { id: "todos", label: "Todos", n: (orders.data ?? []).length },
  ];

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Pedidos</h1>
          <p className="text-sm text-muted-foreground">Últimas 24 horas e todos os pedidos ainda em curso. Atualiza sozinho.</p>
        </div>
        <Button asChild>
          <Link to="/app/restaurante/pdv">Novo pedido</Link>
        </Button>
      </header>

      {isManager && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["Em curso", String(summary.open)],
            ["A pagar", money(summary.unpaidTotal)],
            ["Recebido", money(summary.paidTotal)],
            ["Pedidos", String(summary.count)],
          ].map(([k, v]) => (
            <div key={k} className="rounded-xl border border-border bg-card p-3">
              <p className="text-xs text-muted-foreground">{k}</p>
              <p className="text-xl font-semibold tabular-nums">{v}</p>
            </div>
          ))}
        </div>
      )}

      <nav className="-mx-1 flex gap-2 overflow-x-auto px-1" aria-label="Filtro">
        {filters.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={filter === f.id}
            onClick={() => setFilter(f.id)}
            className={cn(
              "flex h-11 shrink-0 items-center gap-2 rounded-full border-2 px-4 text-sm font-medium",
              filter === f.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:border-primary/50",
            )}
          >
            {f.label}
            <span className="tabular-nums opacity-80">{f.n}</span>
          </button>
        ))}
      </nav>

      {orders.isLoading ? (
        <StateBox kind="loading" />
      ) : orders.error ? (
        <StateBox kind="error" text={orderErrorMessage(orders.error)} />
      ) : list.length === 0 ? (
        <StateBox kind="empty" text={filter === "em_curso" ? "Não há pedidos em curso." : "Sem pedidos."} />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {list.map((o) => {
            const Icon = CHANNEL_ICON[o.channel];
            const next = nextStatus(o.status, o.channel);
            const lines = (items.data ?? []).filter((i) => i.order_id === o.id);
            const blockedByPayment = next === "entregue" && o.payment_status !== "pago";
            const time = new Date(o.created_at).toLocaleTimeString(company.locale, { hour: "2-digit", minute: "2-digit" });
            return (
              <li key={o.id} className="flex flex-col rounded-xl border border-border bg-card">
                <div className="flex items-start gap-3 border-b border-border p-4">
                  <div className="text-3xl font-bold leading-none tabular-nums">#{o.number}</div>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 text-sm font-medium">
                      <Icon className="h-4 w-4" /> {CHANNEL_LABEL[o.channel]} · <span className="tabular-nums">{time}</span>
                    </p>
                    {o.customer_name && <p className="truncate text-sm text-muted-foreground">{o.customer_name}</p>}
                  </div>
                  <span className={cn("rounded-full border px-2.5 py-1 text-xs font-semibold", STATUS_STYLE[o.status])}>{STATUS_LABEL[o.status]}</span>
                </div>

                <div className="flex-1 space-y-2 p-4 text-sm">
                  {o.channel === "entrega" && (o.delivery_address || o.customer_phone) && (
                    <div className="space-y-1 rounded-lg bg-surface p-2 text-xs">
                      {o.delivery_address && (
                        <p className="flex gap-1.5">
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {o.delivery_address}
                          {o.delivery_postal_code ? ` · ${o.delivery_postal_code}` : ""}
                        </p>
                      )}
                      {o.zone_name && (
                        <p className="pl-5 text-muted-foreground">
                          Zona {o.zone_name} · taxa {money(Number(o.delivery_fee))}
                        </p>
                      )}
                      {o.customer_phone && (
                        <p className="flex gap-1.5">
                          <Phone className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {o.customer_phone}
                        </p>
                      )}
                    </div>
                  )}
                  {items.isLoading ? (
                    <p className="text-xs text-muted-foreground">A carregar itens…</p>
                  ) : (
                    <ul className="space-y-1">
                      {lines.map((l) => {
                        const extra = [l.size_name, l.half_name ? `½ ${l.half_name}` : null, ...(l.modifiers ?? []).map((m) => m.name)]
                          .filter(Boolean)
                          .join(" · ");
                        return (
                          <li key={l.id} className="flex gap-2">
                            <span className="w-7 shrink-0 font-semibold tabular-nums">{l.quantity}×</span>
                            <span className="min-w-0 flex-1">
                              {l.name}
                              {extra && <span className="block text-xs text-muted-foreground">{extra}</span>}
                              {l.notes && <span className="block text-xs italic text-muted-foreground">“{l.notes}”</span>}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  {o.notes && <p className="text-xs italic text-muted-foreground">Obs.: {o.notes}</p>}
                  {o.status === "cancelado" && o.cancel_reason && <p className="text-xs text-destructive">Motivo: {o.cancel_reason}</p>}
                </div>

                <div className="space-y-3 border-t border-border p-4">
                  <div className="flex items-center justify-between">
                    <Badge variant={o.payment_status === "pago" ? "secondary" : "outline"} className={cn(o.payment_status === "a_pagar" && "border-amber-300 text-amber-900")}>
                      {o.payment_status === "pago" ? `Pago · ${o.payment_method ? PAYMENT_LABEL[o.payment_method] : ""}` : "A pagar"}
                    </Badge>
                    <span className="text-lg font-bold tabular-nums">{money(Number(o.total))}</span>
                  </div>
                  {o.channel === "entrega" && withCouriers && o.status !== "cancelado" && o.status !== "entregue" && (
                    <CourierSelect order={o} couriers={couriers.data ?? []} onDone={invalidate} />
                  )}
                  {o.channel === "entrega" && o.courier_name && (!withCouriers || o.status === "entregue") && (
                    <p className="flex items-center gap-1.5 text-sm">
                      <Bike className="h-4 w-4" /> {o.courier_name}
                    </p>
                  )}
                  {o.status !== "cancelado" && (
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" className="h-10 flex-1" onClick={() => void print(o, "cliente")}>
                        <Printer className="mr-1 h-4 w-4" /> Talão
                      </Button>
                      <Button variant="outline" size="sm" className="h-10 flex-1" onClick={() => void print(o, "cozinha")}>
                        <ChefHat className="mr-1 h-4 w-4" /> Comanda
                      </Button>
                    </div>
                  )}
                  {o.status !== "cancelado" && o.status !== "entregue" && (
                    <div className="flex flex-wrap gap-2">
                      {o.payment_status === "a_pagar" && (
                        <Button variant="outline" className="h-12 flex-1" onClick={() => setPaying(o)}>
                          Receber
                        </Button>
                      )}
                      {next && (
                        <Button
                          className="h-12 flex-1"
                          disabled={blockedByPayment || (advance.isPending && advance.variables?.o.id === o.id)}
                          title={blockedByPayment ? "Registe o pagamento primeiro" : undefined}
                          onClick={() => advance.mutate({ o, to: next })}
                        >
                          {advance.isPending && advance.variables?.o.id === o.id && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
                          {nextStatusLabel(next)}
                        </Button>
                      )}
                      {canCancelOrder(o, { isManager, userId: user?.id ?? null }) && (
                        <Button variant="ghost" className="h-12 text-destructive hover:text-destructive" aria-label={`Cancelar pedido ${o.number}`} onClick={() => setCancelling(o)}>
                          <X className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <PayDialog order={paying} methods={paymentMethodsFor(company.country)} money={money} onClose={() => setPaying(null)} onDone={invalidate} />
      <CancelDialog order={cancelling} onClose={() => setCancelling(null)} onDone={invalidate} />
    </div>
  );
}

function PayDialog({
  order,
  methods,
  money,
  onClose,
  onDone,
}: {
  order: RestaurantOrder | null;
  methods: PaymentMethod[];
  money: (n: number) => string;
  onClose: () => void;
  onDone: () => void;
}) {
  const [method, setMethod] = useState<PaymentMethod>("dinheiro");
  const [received, setReceived] = useState("");
  const total = Number(order?.total ?? 0);
  const amount = method === "dinheiro" && received.trim() ? (parseMoney(received) ?? NaN) : total;
  const change = changeFor(total, amount);
  const pay = useMutation({
    mutationFn: () => payOrder(order!.id, { method, amount }),
    onSuccess: () => {
      toast.success("Pagamento registado");
      setReceived("");
      onClose();
      onDone();
    },
    onError: (e) => toast.error(orderErrorMessage(e)),
  });
  return (
    <Dialog open={!!order} onOpenChange={(o) => !o && !pay.isPending && onClose()}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Receber pedido #{order?.number}</DialogTitle>
          <DialogDescription>Total: {money(total)}</DialogDescription>
        </DialogHeader>
        <ModalBody className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            {methods.map((m) => (
              <Button key={m} type="button" variant={method === m ? "default" : "outline"} className="h-12" onClick={() => setMethod(m)}>
                {PAYMENT_LABEL[m]}
              </Button>
            ))}
          </div>
          {method === "dinheiro" && (
            <div className="space-y-2">
              <Label htmlFor="pay-received">Valor recebido</Label>
              <Input id="pay-received" className="h-12 text-lg tabular-nums" inputMode="decimal" value={received} onChange={(e) => setReceived(e.target.value)} placeholder={money(total)} />
              <div className="flex flex-wrap gap-2">
                {quickCashAmounts(total).map((v) => (
                  <Button key={v} type="button" variant="outline" className="h-11 tabular-nums" onClick={() => setReceived(String(v).replace(".", ","))}>
                    {money(v)}
                  </Button>
                ))}
              </div>
              <p className="text-sm">
                Troco: <strong className="tabular-nums">{change === null ? "—" : money(change)}</strong>
              </p>
            </div>
          )}
        </ModalBody>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={pay.isPending}>
            Voltar
          </Button>
          <Button onClick={() => pay.mutate()} disabled={pay.isPending || change === null}>
            {pay.isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />} Confirmar pagamento
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CancelDialog({ order, onClose, onDone }: { order: RestaurantOrder | null; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState("");
  const cancel = useMutation({
    mutationFn: () => cancelOrder(order!.id, reason.trim()),
    onSuccess: (r) => {
      toast.success(r?.was_paid ? "Pedido cancelado. Atenção: já estava pago — devolva o valor ao cliente." : "Pedido cancelado");
      setReason("");
      onClose();
      onDone();
    },
    onError: (e) => toast.error(orderErrorMessage(e)),
  });
  return (
    <Dialog open={!!order} onOpenChange={(o) => !o && !cancel.isPending && onClose()}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Cancelar pedido #{order?.number}?</DialogTitle>
          <DialogDescription>
            O pedido fica no histórico como cancelado.
            {order?.payment_status === "pago" ? " Já está pago: lembre-se de devolver o valor ao cliente." : ""}
          </DialogDescription>
        </DialogHeader>
        <ModalBody className="space-y-1.5">
          <Label htmlFor="cancel-reason">Motivo</Label>
          <Textarea id="cancel-reason" rows={2} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ex.: cliente desistiu" />
        </ModalBody>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={cancel.isPending}>
            Voltar
          </Button>
          <Button variant="destructive" onClick={() => cancel.mutate()} disabled={cancel.isPending || !reason.trim()}>
            {cancel.isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />} Cancelar pedido
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
