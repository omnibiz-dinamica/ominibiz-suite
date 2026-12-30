import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Armchair, ArrowLeft, CheckCircle2, ChefHat, ChevronUp, Printer, ClipboardList, Minus, Pizza, Plus, Search, ShoppingCart, Trash2, UtensilsCrossed } from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { ModuleGuard } from "@/components/ModuleGuard";
import { MenuPhoto } from "@/components/restaurant/MenuPhoto";
import { StateBox } from "@/components/retail/RetailShell";
import { ItemConfigurator, needsConfigurator } from "@/components/restaurant/ItemConfigurator";
import { CheckoutDialog, type CheckoutValue } from "@/components/restaurant/CheckoutDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, ModalBody } from "@/components/ui/dialog";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth";
import { formatMoney, useRetailCompany } from "@/lib/retail";
import { normalizeSearch } from "@/lib/messages/format";
import { filterMenuItems, itemFromPrice, menuErrorMessage, type MenuItem } from "@/lib/restaurant/menu";
import {
  menuPhotoUrl,
  useItemGroupLinks,
  useMenuCategories,
  useMenuItems,
  useMenuSizes,
  useModifierGroups,
  useModifierOptions,
  useRestaurantSettings,
} from "@/lib/restaurant/menu-api";
import { ORDERS_QK, createOrder, orderErrorMessage, useDeliveryZones, useTableSessions } from "@/lib/restaurant/orders-api";
import { activeZones } from "@/lib/restaurant/delivery";
import { printOrder } from "@/lib/restaurant/print";
import {
  CHANNEL_LABEL,
  addLine,
  cartTotals,
  itemSizes,
  lineDescription,
  lineUnitPrice,
  paymentMethodsFor,
  type CartLine,
  type MenuData,
  type OrderChannel,
} from "@/lib/restaurant/pos";
import { RESTAURANT_MODAL } from "@/components/restaurant/modal";

const MANAGER_ROLES = new Set(["manager", "owner", "super_admin"]);
const DESKTOP_QUERY = "(min-width: 1024px)";

function useIsDesktop() {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(DESKTOP_QUERY);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(DESKTOP_QUERY).matches,
    () => true,
  );
}

type PdvSearch = { mesa?: string };

export const Route = createFileRoute("/app/restaurante/pdv")({
  // Etapa 5: ?mesa=<conta aberta> lança uma ronda na conta da mesa (sem cobrar).
  validateSearch: (s: Record<string, unknown>): PdvSearch => (typeof s.mesa === "string" && /^[0-9a-f-]{36}$/i.test(s.mesa) ? { mesa: s.mesa } : {}),
  head: () => ({
    meta: [
      { title: "PDV · Restaurante · OmniBiz" },
      { name: "description", content: "PDV touch do restaurante com fotos dos produtos." },
    ],
  }),
  component: () => (
    <RoleGuard allow={["manager", "owner", "super_admin", "employee"]}>
      <ModuleGuard module="restaurant_orders">
        <ModuleGuard module="restaurant_menu">
          <PdvPage />
        </ModuleGuard>
      </ModuleGuard>
    </RoleGuard>
  ),
});

function PdvPage() {
  const { currentCompanyId, effectiveRole } = useAuth();
  const isManager = !!effectiveRole && MANAGER_ROLES.has(effectiveRole);
  const company = useRetailCompany();
  const money = (n: number) => formatMoney(n, company.locale, company.currency);
  const qc = useQueryClient();
  const isDesktop = useIsDesktop();

  const items = useMenuItems();
  const cats = useMenuCategories();
  const sizes = useMenuSizes();
  const groups = useModifierGroups();
  const options = useModifierOptions();
  const links = useItemGroupLinks();
  const settings = useRestaurantSettings();
  const zones = useDeliveryZones();
  const { mesa } = Route.useSearch();
  const tableSessions = useTableSessions();
  const mesaSession = mesa ? ((tableSessions.data ?? []).find((s) => s.id === mesa && s.status === "aberta") ?? null) : null;
  const mesaGone = !!mesa && !tableSessions.isLoading && !mesaSession;

  const menu: MenuData = useMemo(
    () => ({
      items: items.data ?? [],
      sizes: sizes.data ?? [],
      groups: groups.data ?? [],
      options: options.data ?? [],
      links: links.data ?? [],
      rule: settings.data?.half_price_rule ?? "maior",
    }),
    [items.data, sizes.data, groups.data, options.data, links.data, settings.data],
  );

  const [category, setCategory] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [configuring, setConfiguring] = useState<MenuItem | null>(null);
  const [lines, setLines] = useState<CartLine[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutKey, setCheckoutKey] = useState(0);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [done, setDone] = useState<{ orderId: string; number: number; change: number | null; channel: OrderChannel; paid: boolean } | null>(null);
  const orderKey = useRef<string>(crypto.randomUUID());

  const activeCats = (cats.data ?? []).filter((c) => c.active);
  const visible = useMemo(() => {
    const activeCatIds = new Set(activeCats.map((c) => c.id));
    return filterMenuItems(menu.items, { category, status: "active", search }, normalizeSearch).filter(
      (i) => !i.category_id || activeCatIds.has(i.category_id),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menu.items, category, search, cats.data]);

  const totals = cartTotals(menu, lines);
  const count = lines.reduce((s, l) => s + l.quantity, 0);

  const tap = (item: MenuItem) => {
    if (needsConfigurator(menu, item)) return setConfiguring(item);
    const s = itemSizes(menu.sizes, item.id);
    setLines((cur) =>
      addLine(cur, { key: crypto.randomUUID(), itemId: item.id, sizeId: s[0]?.id ?? null, halfItemId: null, optionIds: [], quantity: 1, notes: "" }),
    );
  };

  const changeQty = (key: string, delta: number) =>
    setLines((cur) => cur.flatMap((l) => (l.key !== key ? [l] : l.quantity + delta <= 0 ? [] : [{ ...l, quantity: Math.min(99, l.quantity + delta) }])));

  const submit = useMutation({
    mutationFn: (v: CheckoutValue) =>
      createOrder({
        companyId: currentCompanyId!,
        lines,
        order: {
          channel: v.channel,
          customer_name: v.customer_name || undefined,
          customer_phone: v.customer_phone || undefined,
          delivery_address: v.delivery_address || undefined,
          notes: v.notes || undefined,
          discount: v.discount || undefined,
          delivery_fee: v.delivery_fee || undefined,
          zone_id: v.zone_id ?? undefined,
          delivery_postal_code: v.delivery_postal_code || undefined,
        },
        payment: v.payment,
        idempotencyKey: orderKey.current,
      }).then((r) => ({ r, v })),
    onSuccess: ({ r, v }) => {
      orderKey.current = crypto.randomUUID();
      setDone({ orderId: r.order_id, number: r.number, change: r.change ?? null, channel: v.channel, paid: !!v.payment });
      setLines([]);
      setCheckoutOpen(false);
      setCartOpen(false);
      setCheckoutKey((k) => k + 1);
      setCheckoutError(null);
      qc.invalidateQueries({ queryKey: [ORDERS_QK] });
    },
    // A chave fica igual: tentar de novo nunca duplica o pedido.
    onError: (e) => setCheckoutError(orderErrorMessage(e)),
  });

  // Ronda de mesa: vai para a cozinha sem pagamento; a conta fecha-se em Mesas.
  const sendRound = useMutation({
    mutationFn: () =>
      createOrder({
        companyId: currentCompanyId!,
        lines,
        order: { channel: "mesa", table_session_id: mesa! },
        payment: null,
        idempotencyKey: orderKey.current,
      }),
    onSuccess: (r) => {
      orderKey.current = crypto.randomUUID();
      setDone({ orderId: r.order_id, number: r.number, change: null, channel: "mesa", paid: false });
      setLines([]);
      setCartOpen(false);
      qc.invalidateQueries({ queryKey: [ORDERS_QK] });
    },
    onError: (e) => toast.error(orderErrorMessage(e)),
  });

  const loading = items.isLoading || sizes.isLoading || cats.isLoading || groups.isLoading || options.isLoading || links.isLoading || settings.isLoading;
  const loadError = items.error || sizes.error || cats.error || groups.error || options.error || links.error || settings.error;

  const cartInner = (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className={cn("flex items-center justify-between border-b border-border px-4 py-3", !isDesktop && "pr-16")}>
        <h2 className="font-semibold">Pedido</h2>
        {lines.length > 0 && (
          <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => setLines([])}>
            <Trash2 className="mr-1 h-4 w-4" /> Limpar
          </Button>
        )}
      </div>
      {lines.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center text-sm text-muted-foreground">
          <ShoppingCart className="h-8 w-8 opacity-50" />
          Toque num produto para começar.
        </div>
      ) : (
        <ul className="flex-1 divide-y divide-border overflow-y-auto">
          {lines.map((l) => {
            const item = menu.items.find((i) => i.id === l.itemId);
            const unit = lineUnitPrice(menu, l);
            const desc = lineDescription(menu, l);
            return (
              <li key={l.key} className="space-y-2 px-4 py-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium leading-tight">{item?.name ?? "Produto indisponível"}</p>
                    {desc && <p className="text-xs text-muted-foreground">{desc}</p>}
                    {unit == null && <p className="text-xs text-destructive">Já não está disponível no Menu. Remova esta linha.</p>}
                  </div>
                  <span className="shrink-0 font-semibold tabular-nums">{unit == null ? "—" : money(unit * l.quantity)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="icon" className="h-11 w-11" aria-label="Menos um" onClick={() => changeQty(l.key, -1)}>
                    <Minus className="h-4 w-4" />
                  </Button>
                  <span className="w-8 text-center font-semibold tabular-nums">{l.quantity}</span>
                  <Button variant="outline" size="icon" className="h-11 w-11" aria-label="Mais um" onClick={() => changeQty(l.key, 1)}>
                    <Plus className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="ml-auto h-11 w-11 text-muted-foreground"
                    aria-label="Remover linha"
                    onClick={() => setLines((cur) => cur.filter((x) => x.key !== l.key))}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <div className="space-y-3 border-t border-border p-4">
        <div className="flex items-baseline justify-between">
          <span className="text-sm text-muted-foreground tabular-nums">
            {count} {count === 1 ? "item" : "itens"}
          </span>
          <span className="text-2xl font-bold tabular-nums">{money(totals.total)}</span>
        </div>
        {mesa ? (
          <Button
            className="h-14 w-full text-base font-semibold"
            disabled={lines.length === 0 || totals.invalid > 0 || !mesaSession || sendRound.isPending}
            onClick={() => sendRound.mutate()}
          >
            <ChefHat className="mr-2 h-5 w-5" /> {sendRound.isPending ? "A enviar…" : "Enviar para a cozinha"}
          </Button>
        ) : (
          <Button
            className="h-14 w-full text-base font-semibold"
            disabled={lines.length === 0 || totals.invalid > 0}
            onClick={() => {
              setCheckoutError(null);
              setCheckoutOpen(true);
            }}
          >
            Cobrar
          </Button>
        )}
      </div>
    </div>
  );

  return (
    <div className={cn("space-y-4", !isDesktop && "pb-24")}>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
            {mesa ? (
              <>
                <Armchair className="h-6 w-6 text-primary-ink" /> {mesaSession?.table_name ?? "Mesa"}
              </>
            ) : (
              "PDV"
            )}
          </h1>
          <p className="text-sm text-muted-foreground">
            {mesa ? "Nova ronda: vai para a cozinha e entra na conta da mesa. Paga-se ao fechar a conta." : "Toque nos produtos para montar o pedido."}
          </p>
        </div>
        {mesa ? (
          <Button asChild variant="outline">
            <Link to="/app/restaurante/mesas">
              <ArrowLeft className="mr-1 h-4 w-4" /> Mesas
            </Link>
          </Button>
        ) : (
          <Button asChild variant="outline">
            <Link to="/app/restaurante/pedidos">
              <ClipboardList className="mr-1 h-4 w-4" /> Pedidos
            </Link>
          </Button>
        )}
      </header>

      {mesaGone && (
        <div role="alert" className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm">
          Esta conta de mesa já não está aberta. Volte a <Link to="/app/restaurante/mesas" className="font-semibold underline">Mesas</Link> e abra a mesa.
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
            <Input className="h-12 pl-10 text-base" placeholder="Procurar produto" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <nav className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" aria-label="Categorias">
            {[{ id: "all", name: "Tudo", color: null as string | null }, ...activeCats].map((c) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={category === c.id}
                onClick={() => setCategory(c.id)}
                className={cn(
                  "flex h-12 shrink-0 items-center gap-2 rounded-full border-2 px-5 text-sm font-medium transition",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                  category === c.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:border-primary/50",
                )}
              >
                {c.color && <span className="h-3 w-3 rounded-full" style={{ background: c.color }} />}
                {c.name}
              </button>
            ))}
          </nav>

          {loading ? (
            <StateBox kind="loading" />
          ) : loadError ? (
            <StateBox kind="error" text={menuErrorMessage(loadError)} />
          ) : visible.length === 0 ? (
            <StateBox
              kind="empty"
              text={menu.items.length === 0 ? "O Menu está vazio. Um gestor tem de criar os produtos em Restaurante › Menu." : "Nenhum produto aqui."}
            />
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {visible.map((item) => {
                const photo = menuPhotoUrl(item.photo_path);
                const cat = activeCats.find((c) => c.id === item.category_id);
                const p = itemFromPrice(item, menu.sizes);
                const inCart = lines.filter((l) => l.itemId === item.id).reduce((s, l) => s + l.quantity, 0);
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => tap(item)}
                      className="group relative flex h-full w-full flex-col overflow-hidden rounded-2xl border border-border bg-card text-left shadow-sm transition active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                      aria-label={`${item.name}, ${money(p.price)}`}
                    >
                      <div className="relative aspect-[4/3] w-full overflow-hidden bg-surface-muted">
                        <MenuPhoto src={photo} isPizza={item.is_pizza} iconClassName="h-10 w-10" className="transition group-hover:scale-105" />
                        {cat?.color && <span className="absolute inset-x-0 top-0 h-1.5" style={{ background: cat.color }} />}
                        {inCart > 0 && (
                          <span className="absolute right-2 top-2 flex h-8 min-w-8 items-center justify-center rounded-full bg-primary px-2 text-sm font-bold text-primary-foreground shadow tabular-nums">
                            {inCart}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-1 flex-col gap-1 p-3">
                        <span className="line-clamp-2 text-base font-semibold leading-tight">{item.name}</span>
                        <span className="mt-auto text-base font-bold tabular-nums text-primary-ink">
                          {p.from && <span className="text-xs font-normal text-muted-foreground">desde </span>}
                          {money(p.price)}
                        </span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {isDesktop ? (
          <aside className="flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm lg:sticky lg:top-4 lg:h-[calc(100dvh-11rem)] lg:min-h-[420px] lg:self-start">
            {cartInner}
          </aside>
        ) : (
          <>
            <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-4px_16px_rgba(24,34,15,0.08)] backdrop-blur">
              <button
                type="button"
                onClick={() => setCartOpen(true)}
                className="flex h-[52px] w-full items-center justify-between gap-3 rounded-xl bg-primary px-4 text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-dark"
                aria-label="Abrir pedido"
              >
                <span className="flex items-center gap-2 text-sm font-semibold">
                  <ShoppingCart className="h-5 w-5" />
                  {count === 0 ? "Pedido vazio" : `${count} ${count === 1 ? "item" : "itens"}`}
                </span>
                <span className="flex items-center gap-1 text-lg font-bold tabular-nums">
                  {money(totals.total)} <ChevronUp className="h-5 w-5" />
                </span>
              </button>
            </div>
            <Drawer open={cartOpen} onOpenChange={setCartOpen}>
              <DrawerContent className="flex h-[92dvh] max-h-[92dvh] flex-col p-0">
                <DrawerTitle className="sr-only">Pedido</DrawerTitle>
                {cartInner}
              </DrawerContent>
            </Drawer>
          </>
        )}
      </div>

      <ItemConfigurator
        item={configuring}
        menu={menu}
        money={money}
        onClose={() => setConfiguring(null)}
        onAdd={(line) => {
          setLines((cur) => addLine(cur, { ...line, key: crypto.randomUUID() }));
          setConfiguring(null);
          toast.success("Adicionado ao pedido");
        }}
      />

      <CheckoutDialog
        key={checkoutKey}
        open={checkoutOpen}
        subtotal={totals.subtotal}
        lineCount={lines.length}
        canDiscount={isManager}
        methods={paymentMethodsFor(company.country)}
        zones={activeZones(zones.data ?? [])}
        money={money}
        saving={submit.isPending}
        error={checkoutError}
        onClose={() => setCheckoutOpen(false)}
        onConfirm={(v) => submit.mutate(v)}
      />

      <Dialog open={!!done} onOpenChange={(o) => !o && setDone(null)}>
        <DialogContent size="sm" className={cn(RESTAURANT_MODAL, "sm:max-w-sm")}>
          <DialogHeader icon={CheckCircle2} title={`Pedido nº ${done?.number ?? ""}`} description={done?.channel === "mesa" ? `${mesaSession?.table_name ?? "Mesa"} · enviado para a cozinha` : `${done ? CHANNEL_LABEL[done.channel] : ""} · ${done?.paid ? "pago" : "a pagar"}`} />
          <ModalBody className="space-y-4">
            {done?.change != null && done.change > 0 && (
              <p className="text-center text-lg">
                Troco: <strong className="text-2xl tabular-nums">{money(done.change)}</strong>
              </p>
            )}
            <Button
              variant="outline"
              className="h-12 w-full"
              onClick={() =>
                done &&
                void printOrder({ orderId: done.orderId, companyId: currentCompanyId!, kind: done.channel === "mesa" ? "cozinha" : "cliente", money, locale: company.locale }).catch((e) =>
                  toast.error(orderErrorMessage(e)),
                )
              }
            >
              <Printer className="mr-2 h-4 w-4" /> {done?.channel === "mesa" ? "Imprimir comanda" : "Imprimir talão"}
            </Button>
            {done?.channel === "mesa" ? (
              <>
                <Button asChild className="h-14 w-full text-base font-semibold">
                  <Link to="/app/restaurante/mesas">Voltar às mesas</Link>
                </Button>
                <Button variant="outline" className="h-12 w-full" onClick={() => setDone(null)}>
                  Outra ronda nesta mesa
                </Button>
              </>
            ) : (
              <Button className="h-14 w-full text-base font-semibold" onClick={() => setDone(null)}>
                Novo pedido
              </Button>
            )}
          </ModalBody>
        </DialogContent>
      </Dialog>
    </div>
  );
}
