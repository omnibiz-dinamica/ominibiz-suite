import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Banknote, Bike, CheckCircle2, ChefHat, Clock, Loader2, MapPin, Navigation, Phone, Truck } from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { ModuleGuard } from "@/components/ModuleGuard";
import { StateBox } from "@/components/retail/RetailShell";
import { CourierSelect } from "@/components/restaurant/CourierSelect";
import { PayDialog } from "@/components/restaurant/PayDialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { formatMoney, useRetailCompany } from "@/lib/retail";
import {
  ORDERS_QK,
  orderErrorMessage,
  setOrderStatus,
  useCompanyModuleCheck,
  useCouriers,
  useRecentOrders,
  type RestaurantOrder,
} from "@/lib/restaurant/orders-api";
import { PAYMENT_LABEL, paymentMethodsFor, type OrderStatus } from "@/lib/restaurant/pos";
import { deliveryBoard, deliveryMinutes, mapsUrl } from "@/lib/restaurant/delivery";
import { elapsedMinutes, formatElapsed } from "@/lib/restaurant/kitchen";

export const Route = createFileRoute("/app/restaurante/delivery")({
  head: () => ({
    meta: [
      { title: "Delivery · Restaurante · OmniBiz" },
      { name: "description", content: "Entregas: prontas para sair, em rota e entregues, com entregador e morada." },
    ],
  }),
  component: () => (
    <RoleGuard allow={["manager", "owner", "super_admin", "employee"]}>
      <ModuleGuard module="restaurant_delivery">
        <ModuleGuard module="restaurant_orders">
          <DeliveryPage />
        </ModuleGuard>
      </ModuleGuard>
    </RoleGuard>
  ),
});

function DeliveryPage() {
  const company = useRetailCompany();
  const money = (n: number) => formatMoney(n, company.locale, company.currency);
  const qc = useQueryClient();
  const orders = useRecentOrders();
  const couriers = useCouriers();
  const hasModule = useCompanyModuleCheck();
  const withCouriers = hasModule("restaurant_couriers");
  const board = deliveryBoard(orders.data ?? []);
  const [now, setNow] = useState(() => Date.now());
  const [paying, setPaying] = useState<RestaurantOrder | null>(null);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  const invalidate = () => qc.invalidateQueries({ queryKey: [ORDERS_QK] });

  const advance = useMutation({
    mutationFn: ({ o, to }: { o: RestaurantOrder; to: OrderStatus }) => setOrderStatus(o.id, to),
    onSuccess: invalidate,
    onError: (e) => {
      toast.error(orderErrorMessage(e));
      invalidate();
    },
  });
  const time = (iso?: string | null) => (iso ? new Date(iso).toLocaleTimeString(company.locale, { hour: "2-digit", minute: "2-digit" }) : "—");

  const card = (o: RestaurantOrder, col: "preparing" | "ready" | "onRoute" | "delivered") => {
    const busy = advance.isPending && advance.variables?.o.id === o.id;
    const mins = deliveryMinutes(o.dispatched_at, o.delivered_at);
    const unpaid = o.payment_status !== "pago";
    return (
      <li key={o.id} className="space-y-2 rounded-xl border border-border bg-card p-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xl font-bold tabular-nums">#{o.number}</p>
            {o.customer_name && <p className="text-sm">{o.customer_name}</p>}
          </div>
          <div className="text-right">
            <p className="font-semibold tabular-nums">{money(Number(o.total))}</p>
            <Badge variant={unpaid ? "outline" : "secondary"} className={cn(unpaid && "border-amber-300 text-amber-900")}>
              {unpaid ? "Cobrar na entrega" : `Pago${o.payment_method ? ` · ${PAYMENT_LABEL[o.payment_method]}` : ""}`}
            </Badge>
          </div>
        </div>
        {o.delivery_address && (
          <a
            href={mapsUrl(o.delivery_address, o.delivery_postal_code)}
            target="_blank"
            rel="noreferrer"
            className="flex items-start gap-1.5 rounded-lg bg-surface p-2 text-sm hover:underline"
          >
            <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              {o.delivery_address}
              {o.delivery_postal_code ? ` · ${o.delivery_postal_code}` : ""}
              {o.zone_name && <span className="block text-xs text-muted-foreground">Zona {o.zone_name}</span>}
            </span>
            <Navigation className="ml-auto mt-0.5 h-4 w-4 shrink-0 text-primary-ink" />
          </a>
        )}
        {o.customer_phone && (
          <a href={`tel:${o.customer_phone.replace(/\s+/g, "")}`} className="flex items-center gap-1.5 text-sm hover:underline">
            <Phone className="h-4 w-4" /> {o.customer_phone}
          </a>
        )}
        <p className="flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
          <Clock className="h-3.5 w-3.5" />
          {col === "delivered"
            ? o.dispatched_at || o.delivered_at
              ? `Saiu ${time(o.dispatched_at)} · entregue ${time(o.delivered_at)}${mins !== null ? ` (${mins} min)` : ""}`
              : "Entregue (sem horas registadas)"
            : col === "onRoute"
              ? `Saiu às ${time(o.dispatched_at)} · há ${formatElapsed(elapsedMinutes(o.dispatched_at ?? o.created_at, now))}`
              : `Pedido há ${formatElapsed(elapsedMinutes(o.created_at, now))}`}
        </p>
        {withCouriers && col !== "delivered" ? (
          <CourierSelect order={o} couriers={couriers.data ?? []} onDone={invalidate} />
        ) : (
          o.courier_name && (
            <p className="flex items-center gap-1.5 text-sm">
              <Bike className="h-4 w-4" /> {o.courier_name}
            </p>
          )
        )}
        {col === "ready" && (
          <Button className="h-12 w-full" disabled={busy} onClick={() => advance.mutate({ o, to: "saiu" })}>
            {busy && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
            <Truck className="mr-1 h-4 w-4" /> Saiu para entrega
          </Button>
        )}
        {col === "onRoute" && (
          <Button
            className="h-12 w-full"
            disabled={busy || unpaid}
            title={unpaid ? "Registe o pagamento em Pedidos antes de marcar como entregue" : undefined}
            onClick={() => advance.mutate({ o, to: "entregue" })}
          >
            {busy && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
            <CheckCircle2 className="mr-1 h-4 w-4" /> Entregue
          </Button>
        )}
        {(col === "onRoute" || col === "ready") && unpaid && (
          <Button variant="outline" className="h-12 w-full" onClick={() => setPaying(o)}>
            <Banknote className="mr-1 h-4 w-4" /> Receber {money(Number(o.total))}
          </Button>
        )}
      </li>
    );
  };

  const columns = [
    { key: "preparing" as const, title: "Na cozinha", icon: ChefHat, list: board.preparing },
    { key: "ready" as const, title: "Prontos para sair", icon: CheckCircle2, list: board.ready },
    { key: "onRoute" as const, title: "Em rota", icon: Truck, list: board.onRoute },
    { key: "delivered" as const, title: "Entregues (24 h)", icon: Bike, list: board.delivered },
  ];

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Delivery</h1>
        <p className="text-sm text-muted-foreground">Pedidos de entrega: o que sai, quem leva e quando chegou. Atualiza sozinho.</p>
      </header>
      {orders.isLoading ? (
        <StateBox kind="loading" />
      ) : orders.error ? (
        <StateBox kind="error" text={orderErrorMessage(orders.error)} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {columns.map((c) => (
            <section key={c.key} className="space-y-2">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <c.icon className="h-4 w-4" /> {c.title} <span className="tabular-nums text-muted-foreground">{c.list.length}</span>
              </h2>
              {c.list.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border p-4 text-center text-sm text-muted-foreground">Nenhum</p>
              ) : (
                <ul className="space-y-2">{c.list.map((o) => card(o, c.key))}</ul>
              )}
            </section>
          ))}
        </div>
      )}
      <PayDialog order={paying} methods={paymentMethodsFor(company.country)} money={money} onClose={() => setPaying(null)} onDone={invalidate} />
    </div>
  );
}
