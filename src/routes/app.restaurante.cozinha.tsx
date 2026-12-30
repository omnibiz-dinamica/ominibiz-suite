import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Armchair, Bike, ChefHat, Clock, Expand, Loader2, Printer, ShoppingBag, Store, Volume2, VolumeX } from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { ModuleGuard } from "@/components/ModuleGuard";
import { StateBox } from "@/components/retail/RetailShell";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth";
import { formatMoney, useRetailCompany } from "@/lib/retail";
import { ORDERS_QK, orderErrorMessage, setOrderStatus, useOrderItems, useRecentOrders, type RestaurantOrder } from "@/lib/restaurant/orders-api";
import { CHANNEL_LABEL, type OrderStatus } from "@/lib/restaurant/pos";
import { elapsedMinutes, formatElapsed, kitchenQueue, newOrderIds, urgencyFor, type Urgency } from "@/lib/restaurant/kitchen";
import { itemDetails } from "@/lib/restaurant/receipt";
import { printOrder } from "@/lib/restaurant/print";

const CHANNEL_ICON = { balcao: Store, levar: ShoppingBag, entrega: Bike, mesa: Armchair } as const;
const URGENCY_STYLE: Record<Urgency, { bar: string; badge: string; label: string }> = {
  ok: { bar: "bg-primary", badge: "bg-primary/15 text-foreground", label: "No tempo" },
  atencao: { bar: "bg-amber-400", badge: "bg-amber-100 text-amber-900", label: "Atenção" },
  atraso: { bar: "bg-destructive", badge: "bg-destructive/15 text-destructive", label: "Atrasado" },
};
const SOUND_KEY = "omnibiz.kitchen.sound";

export const Route = createFileRoute("/app/restaurante/cozinha")({
  head: () => ({
    meta: [
      { title: "Cozinha · Restaurante · OmniBiz" },
      { name: "description", content: "Ecrã da cozinha: pedidos por fazer, tempo de espera e pronto." },
    ],
  }),
  component: () => (
    <RoleGuard allow={["manager", "owner", "super_admin", "employee"]}>
      <ModuleGuard module="restaurant_kitchen">
        <ModuleGuard module="restaurant_orders">
          <KitchenPage />
        </ModuleGuard>
      </ModuleGuard>
    </RoleGuard>
  ),
});

/** Toque curto de aviso (Web Audio, sem ficheiros). Silencioso se o navegador não deixar. */
function beep() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    const play = (freq: number, at: number) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = freq;
      o.connect(g);
      g.connect(ctx.destination);
      g.gain.setValueAtTime(0.0001, ctx.currentTime + at);
      g.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + at + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + 0.25);
      o.start(ctx.currentTime + at);
      o.stop(ctx.currentTime + at + 0.3);
    };
    play(880, 0);
    play(1175, 0.3);
    setTimeout(() => ctx.close().catch(() => undefined), 1000);
  } catch {
    /* sem som */
  }
}

function KitchenPage() {
  const { currentCompanyId } = useAuth();
  const company = useRetailCompany();
  const money = (n: number) => formatMoney(n, company.locale, company.currency);
  const qc = useQueryClient();
  const orders = useRecentOrders();
  const queue = useMemo(() => kitchenQueue(orders.data ?? []), [orders.data]);
  const items = useOrderItems(queue.map((o) => o.id));
  const [now, setNow] = useState(() => Date.now());
  const [sound, setSound] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SOUND_KEY) !== "off";
    } catch {
      return true;
    }
  });
  const seen = useRef<Set<string> | null>(null);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  // Aviso de pedido novo (não toca na primeira leitura).
  useEffect(() => {
    if (!orders.data) return;
    const fresh = newOrderIds(seen.current, orders.data);
    if (fresh.length > 0) {
      if (sound) beep();
      toast.info(fresh.length === 1 ? "Novo pedido na cozinha" : `${fresh.length} pedidos novos na cozinha`);
    }
    seen.current = new Set(orders.data.map((o) => o.id));
  }, [orders.data, sound]);

  const toggleSound = () => {
    setSound((s) => {
      const next = !s;
      try {
        localStorage.setItem(SOUND_KEY, next ? "on" : "off");
      } catch {
        /* preferência só nesta sessão */
      }
      if (next) beep();
      return next;
    });
  };

  const fullscreen = () => {
    try {
      if (document.fullscreenElement) void document.exitFullscreen();
      else void document.documentElement.requestFullscreen();
    } catch {
      toast.error("Este navegador não permite ecrã inteiro.");
    }
  };

  const advance = useMutation({
    mutationFn: ({ o, to }: { o: RestaurantOrder; to: OrderStatus }) => setOrderStatus(o.id, to),
    onSuccess: () => qc.invalidateQueries({ queryKey: [ORDERS_QK] }),
    onError: (e) => {
      toast.error(orderErrorMessage(e));
      qc.invalidateQueries({ queryKey: [ORDERS_QK] });
    },
  });

  const print = async (o: RestaurantOrder) => {
    try {
      await printOrder({ orderId: o.id, companyId: currentCompanyId!, kind: "cozinha", money, locale: company.locale });
    } catch (e) {
      toast.error(orderErrorMessage(e));
    }
  };

  const waiting = queue.filter((o) => o.status === "novo").length;
  const cooking = queue.length - waiting;

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
            <ChefHat className="h-6 w-6" /> Cozinha
          </h1>
          <p className="text-sm text-muted-foreground tabular-nums">
            {waiting} por começar · {cooking} em preparo · atualiza sozinho
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="h-11" onClick={toggleSound} aria-pressed={sound}>
            {sound ? <Volume2 className="mr-1 h-4 w-4" /> : <VolumeX className="mr-1 h-4 w-4" />}
            {sound ? "Som ligado" : "Som desligado"}
          </Button>
          <Button variant="outline" className="h-11" onClick={fullscreen}>
            <Expand className="mr-1 h-4 w-4" /> Ecrã inteiro
          </Button>
        </div>
      </header>

      {orders.isLoading ? (
        <StateBox kind="loading" />
      ) : orders.error ? (
        <StateBox kind="error" text={orderErrorMessage(orders.error)} />
      ) : queue.length === 0 ? (
        <StateBox kind="empty" text="Nada por fazer. Os pedidos novos aparecem aqui sozinhos." />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {queue.map((o) => {
            const mins = elapsedMinutes(o.created_at, now);
            const u = URGENCY_STYLE[urgencyFor(mins)];
            const Icon = CHANNEL_ICON[o.channel];
            const lines = (items.data ?? []).filter((i) => i.order_id === o.id);
            const busy = advance.isPending && advance.variables?.o.id === o.id;
            const next: OrderStatus = o.status === "novo" ? "em_preparo" : "pronto";
            return (
              <li key={o.id} className="relative flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm">
                <span className={cn("absolute inset-y-0 left-0 w-2", u.bar)} aria-hidden="true" />
                <div className="flex items-start gap-3 border-b border-border py-3 pl-5 pr-3">
                  <div className="text-4xl font-bold leading-none tabular-nums">#{o.number}</div>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 text-sm font-semibold">
                      <Icon className="h-4 w-4" /> {o.channel === "mesa" && o.table_name ? o.table_name : CHANNEL_LABEL[o.channel]}
                    </p>
                    {o.customer_name && <p className="truncate text-sm text-muted-foreground">{o.customer_name}</p>}
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span className={cn("flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums", u.badge)}>
                      <Clock className="h-3.5 w-3.5" /> {formatElapsed(mins)}
                    </span>
                    <span className="text-[11px] text-muted-foreground">{o.status === "novo" ? "Por começar" : "Em preparo"}</span>
                  </div>
                </div>

                <div className="flex-1 space-y-2 py-3 pl-5 pr-3">
                  {items.isLoading ? (
                    <p className="text-sm text-muted-foreground">A carregar…</p>
                  ) : (
                    <ul className="space-y-2">
                      {lines.map((l) => {
                        const det = itemDetails(l);
                        return (
                          <li key={l.id} className="flex gap-2 text-lg leading-snug">
                            <span className="w-9 shrink-0 font-bold tabular-nums">{l.quantity}×</span>
                            <span className="min-w-0 flex-1">
                              <span className="font-semibold">{l.name}</span>
                              {det && <span className="block text-base text-muted-foreground">{det}</span>}
                              {l.notes && <span className="mt-0.5 block rounded bg-amber-100 px-1.5 text-base font-semibold text-amber-900">» {l.notes}</span>}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  {o.notes && <p className="rounded bg-amber-100 px-2 py-1 text-sm font-semibold text-amber-900">Obs.: {o.notes}</p>}
                </div>

                <div className="flex gap-2 border-t border-border py-3 pl-5 pr-3">
                  <Button
                    className={cn("h-14 flex-1 text-base font-semibold", o.status === "novo" ? "" : "bg-brand text-brand-foreground hover:bg-brand/90")}
                    disabled={busy}
                    onClick={() => advance.mutate({ o, to: next })}
                  >
                    {busy && <Loader2 className="mr-2 h-5 w-5 animate-spin" />}
                    {o.status === "novo" ? "Começar" : "Pronto"}
                  </Button>
                  <Button variant="outline" className="h-14 w-14" aria-label={`Imprimir comanda do pedido ${o.number}`} onClick={() => void print(o)}>
                    <Printer className="h-5 w-5" />
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
