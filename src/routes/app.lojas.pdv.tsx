import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronUp,
  Lock,
  Minus,
  Package,
  PackageX,
  Plus,
  Search,
  SearchX,
  ShoppingCart,
  Trash2,
  UserRound,
} from "lucide-react";
import { RetailShell, StateBox } from "@/components/retail/RetailShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useAuth } from "@/lib/auth";
import { normalizeSearch } from "@/lib/messages/format";
import { ReceiptButton } from "@/components/retail/ReceiptButton";
import {
  PAYMENT_LABEL,
  RETAIL_OPERATOR_ROLES,
  RETAIL_ROLES,
  computeCart,
  formatMoney,
  formatQty,
  paymentMethodsFor,
  retailErrorMessage,
  retailSaleCreate,
  round2,
  useOpenCashSession,
  useRetailBalances,
  useRetailCategories,
  useRetailCompany,
  useRetailProducts,
  useRetailUnits,
  type PaymentMethod,
  type SaleCustomer,
} from "@/lib/retail";

export const Route = createFileRoute("/app/lojas/pdv")({
  head: () => ({
    meta: [
      { title: "PDV · Lojas · OmniBiz" },
      {
        name: "description",
        content: "Ponto de venda: carrinho, pagamentos, troco e comprovativo.",
      },
      { property: "og:title", content: "PDV · Lojas · OmniBiz" },
      {
        property: "og:description",
        content: "Ponto de venda: carrinho, pagamentos, troco e comprovativo.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PdvPage,
});

const UNIT_KEY = "omnibiz:retail:pdv-unit";
const readUnit = () => {
  try {
    return localStorage.getItem(UNIT_KEY) ?? "";
  } catch {
    return "";
  }
};
const saveUnit = (id: string) => {
  try {
    localStorage.setItem(UNIT_KEY, id);
  } catch {
    /* armazenamento indisponível: só não lembra a loja */
  }
};

/** Desktop = ecrã largo (lg, 1024px): carrinho ao lado; abaixo disso, painel inferior. */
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

type CartLine = { productId: string; quantity: number; qtyText?: string };
type PayLine = { key: string; method: PaymentMethod; amount: string };
const parseNum = (v: string) => Number(v.replace(",", "."));

function PdvPage() {
  const { effectiveRole, profile } = useAuth();
  const { country, locale, currency } = useRetailCompany();
  const units = useRetailUnits();
  const products = useRetailProducts();
  const cats = useRetailCategories();
  const balances = useRetailBalances();
  const qc = useQueryClient();

  const activeUnits = (units.data ?? []).filter((u) => u.active);
  const [unitPick, setUnitPick] = useState<string>(readUnit);
  const unitId = activeUnits.some((u) => u.id === unitPick) ? unitPick : (activeUnits[0]?.id ?? "");
  const unit = activeUnits.find((u) => u.id === unitId);
  const session = useOpenCashSession(unitId);
  const isManager = !!effectiveRole && (RETAIL_ROLES as readonly string[]).includes(effectiveRole);
  const methods = paymentMethodsFor(country);

  const isDesktop = useIsDesktop();
  const [cartOpen, setCartOpen] = useState(false);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string>("all");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [discount, setDiscount] = useState("");
  const [customer, setCustomer] = useState<SaleCustomer>({});
  const [pays, setPays] = useState<PayLine[]>([
    { key: crypto.randomUUID(), method: "dinheiro", amount: "" },
  ]);
  const saleKey = useRef<string>(crypto.randomUUID());
  const [done, setDone] = useState<null | {
    code: string;
    total: number;
    change: number;
    saleId: string;
  }>(null);

  const stock = (pid: string) =>
    (balances.data ?? []).find((b) => b.unit_id === unitId && b.product_id === pid)?.quantity ?? 0;
  const sellable = useMemo(() => (products.data ?? []).filter((p) => p.active), [products.data]);
  const shown = useMemo(() => {
    const term = normalizeSearch(q);
    return sellable.filter(
      (p) =>
        (cat === "all" || p.category_id === cat) &&
        (!term ||
          normalizeSearch(p.name).includes(term) ||
          (p.sku ?? "").toLowerCase().includes(term) ||
          (p.barcode ?? "").includes(q.trim())),
    );
  }, [sellable, q, cat]);

  const priced = cart
    .map((l) => ({ ...l, p: sellable.find((p) => p.id === l.productId) }))
    .filter((l): l is CartLine & { p: NonNullable<typeof l.p> } => !!l.p);
  const payInputs = pays.map((p) => ({ method: p.method, amount: parseNum(p.amount) || 0 }));
  const calc = computeCart(
    priced.map((l) => ({ quantity: l.quantity, price: Number(l.p.price) })),
    parseNum(discount) || 0,
    payInputs,
  );
  const maxDiscount = unit
    ? round2((calc.subtotal * Number(unit.max_discount_pct ?? 10)) / 100)
    : 0;
  const discountTooHigh = !isManager && calc.discount > maxDiscount;
  const stockProblem = priced.find((l) => l.quantity > stock(l.productId));

  const add = (pid: string, by = 1) =>
    setCart((c) => {
      const i = c.findIndex((l) => l.productId === pid);
      if (i < 0) return by > 0 ? [...c, { productId: pid, quantity: by }] : c;
      const next = round2(c[i].quantity + by);
      return next <= 0
        ? c.filter((_, j) => j !== i)
        : c.map((l, j) => (j === i ? { ...l, quantity: next, qtyText: undefined } : l));
    });

  const onSearchEnter = () => {
    const term = q.trim();
    if (!term) return;
    const exact = sellable.find(
      (p) => p.barcode === term || (p.sku ?? "").toLowerCase() === term.toLowerCase(),
    );
    const hit = exact ?? (shown.length === 1 ? shown[0] : null);
    if (hit) {
      add(hit.id);
      setQ("");
    } else toast.info("Nenhum produto único para esse código. Escolha na lista.");
  };

  const reset = () => {
    setCart([]);
    setDiscount("");
    setCustomer({});
    setPays([{ key: crypto.randomUUID(), method: "dinheiro", amount: "" }]);
    saleKey.current = crypto.randomUUID();
  };

  const finish = useMutation({
    mutationFn: async () => {
      if (!unitId || !session.data) throw new Error("Abra o caixa desta loja antes de vender.");
      if (!calc.ok) throw new Error(calc.problems[0]);
      if (discountTooHigh)
        throw new Error(`Desconto acima do limite da loja (${unit?.max_discount_pct}%).`);
      if (stockProblem) throw new Error(`Estoque insuficiente de ${stockProblem.p.name}.`);
      const hasCustomer = Object.values(customer).some((v) => (v ?? "").trim());
      return retailSaleCreate({
        unitId,
        lines: priced.map((l) => ({ productId: l.productId, quantity: l.quantity })),
        payments: payInputs.filter((p) => p.amount > 0),
        discount: calc.discount,
        customer: hasCustomer ? customer : null,
        // A mesma chave é reutilizada se o pedido for repetido (rede, duplo clique): não duplica a venda.
        idempotencyKey: saleKey.current,
      });
    },
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ["retail-balances"] });
      qc.invalidateQueries({ queryKey: ["retail-sales"] });
      qc.invalidateQueries({ queryKey: ["retail-cash-totals"] });
      setDone({
        code: r.code ?? "",
        total: Number(r.total ?? calc.total),
        change: Number(r.change_amount ?? calc.change),
        saleId: r.sale_id,
      });
      reset();
      setCartOpen(false);
    },
    onError: (e) => toast.error(retailErrorMessage(e)),
  });

  const money = (v: number) => formatMoney(v, locale, currency);

  const body = (() => {
    if (units.isLoading || products.isLoading || balances.isLoading)
      return <StateBox kind="loading" />;
    if (units.isError || products.isError)
      return <StateBox kind="error" text={retailErrorMessage(units.error ?? products.error)} />;
    if (!activeUnits.length)
      return (
        <StateBox
          kind="empty"
          text={
            isManager
              ? "Crie uma loja ativa primeiro."
              : "Ainda não está vinculado a nenhuma loja. Fale com o gestor."
          }
        />
      );
    if (session.isLoading) return <StateBox kind="loading" />;
    if (!session.data)
      return (
        <div className="rounded-xl border border-dashed border-border bg-surface p-10 text-center text-sm">
          <Lock className="mx-auto mb-2 h-8 w-8 text-muted-foreground opacity-60" />
          <p className="mb-4 text-base text-muted-foreground">O caixa de {unit?.name} está fechado.</p>
          <Button asChild>
            <Link to="/app/lojas/caixa">Abrir caixa</Link>
          </Button>
        </div>
      );
    const inCart = (pid: string) => cart.find((l) => l.productId === pid)?.quantity ?? 0;
    const missing = round2(Math.max(0, calc.total - calc.paid));
    const blockReason = !priced.length
      ? "Adicione pelo menos um produto."
      : stockProblem
        ? `Estoque insuficiente de ${stockProblem.p.name}.`
        : discountTooHigh
          ? "Desconto acima do limite. Peça a um gestor."
          : !calc.ok
            ? calc.problems[0]
            : null;
    const itemCount = priced.reduce((n, l) => n + l.quantity, 0);
    const cartInner = (
      <>
          <header className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
            <h2 className="flex items-center gap-2 font-semibold">
              <ShoppingCart className="h-5 w-5 text-primary-ink" /> Carrinho
              {priced.length > 0 && (
                <span className="rounded-full bg-primary/15 px-2 py-0.5 text-xs font-semibold text-primary-ink tabular-nums">
                  {formatQty(itemCount, locale)}
                </span>
              )}
            </h2>
            <Button
              variant="ghost"
              size="sm"
              className="h-9 text-muted-foreground"
              disabled={!cart.length || finish.isPending}
              onClick={reset}
            >
              Limpar
            </Button>
          </header>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-3">
            {priced.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center text-sm text-muted-foreground">
                <ShoppingCart className="mb-2 h-8 w-8 opacity-50" />
                Toque num produto para adicionar.
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {priced.map((l) => {
                  const over = l.quantity > stock(l.productId);
                  return (
                    <li key={l.productId} className="py-2.5 text-sm">
                      <div className="flex items-start justify-between gap-2">
                        <span className="min-w-0 font-medium leading-snug">{l.p.name}</span>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="-mr-2 -mt-1 h-9 w-9 shrink-0 text-muted-foreground hover:text-destructive"
                          aria-label="Remover"
                          onClick={() => setCart((c) => c.filter((x) => x.productId !== l.productId))}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                      <div className="mt-1 flex items-center gap-1.5">
                        <Button
                          size="icon"
                          variant="outline"
                          className="h-9 w-9"
                          aria-label="Menos"
                          onClick={() => add(l.productId, -1)}
                        >
                          <Minus className="h-4 w-4" />
                        </Button>
                        <Input
                          className="h-9 w-16 text-center tabular-nums"
                          inputMode="decimal"
                          value={l.qtyText ?? String(l.quantity)}
                          aria-label="Quantidade"
                          onChange={(e) => {
                            const raw = e.target.value;
                            const n = parseNum(raw);
                            setCart((c) =>
                              c.map((x) =>
                                x.productId === l.productId
                                  ? {
                                      ...x,
                                      qtyText: raw,
                                      quantity:
                                        Number.isFinite(n) && n > 0 ? round2(n) : x.quantity,
                                    }
                                  : x,
                              ),
                            );
                          }}
                          onBlur={() =>
                            setCart((c) =>
                              c.map((x) =>
                                x.productId === l.productId ? { ...x, qtyText: undefined } : x,
                              ),
                            )
                          }
                        />
                        <Button
                          size="icon"
                          variant="outline"
                          className="h-9 w-9"
                          aria-label="Mais"
                          onClick={() => add(l.productId, 1)}
                        >
                          <Plus className="h-4 w-4" />
                        </Button>
                        <span className="ml-1 text-xs text-muted-foreground tabular-nums">
                          × {money(Number(l.p.price))}
                        </span>
                        <span className="ml-auto font-semibold tabular-nums">
                          {money(round2(l.quantity * Number(l.p.price)))}
                        </span>
                      </div>
                      {over && (
                        <p className="mt-1 flex items-center gap-1 text-xs text-destructive">
                          <AlertTriangle className="h-3.5 w-3.5" /> Só há {formatQty(stock(l.productId), locale)} em
                          estoque.
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="space-y-3 border-t border-border pt-3">
              <label className="block space-y-1 text-sm">
                <span className="text-muted-foreground">
                  Desconto{" "}
                  {isManager ? "" : `(até ${unit?.max_discount_pct ?? 10}% = ${money(maxDiscount)})`}
                </span>
                <Input
                  className="h-10 tabular-nums"
                  inputMode="decimal"
                  placeholder="0,00"
                  value={discount}
                  onChange={(e) => setDiscount(e.target.value)}
                />
                {discountTooHigh && (
                  <span className="text-xs text-destructive">Acima do limite. Peça a um gestor.</span>
                )}
              </label>

              <Collapsible>
                <CollapsibleTrigger asChild>
                  <Button variant="ghost" size="sm" className="h-9 px-0 text-muted-foreground">
                    <UserRound className="mr-1 h-4 w-4" /> Cliente (opcional)
                  </Button>
                </CollapsibleTrigger>
                <CollapsibleContent className="grid gap-2 pt-1">
                  <Input
                    placeholder="Nome"
                    value={customer.name ?? ""}
                    onChange={(e) => setCustomer({ ...customer, name: e.target.value })}
                  />
                  <Input
                    placeholder={country === "BR" ? "CPF/CNPJ" : "NIF"}
                    value={customer.tax_id ?? ""}
                    onChange={(e) => setCustomer({ ...customer, tax_id: e.target.value })}
                  />
                  <Input
                    placeholder="Telefone"
                    inputMode="tel"
                    value={customer.phone ?? ""}
                    onChange={(e) => setCustomer({ ...customer, phone: e.target.value })}
                  />
                  <Input
                    placeholder="E-mail"
                    type="email"
                    value={customer.email ?? ""}
                    onChange={(e) => setCustomer({ ...customer, email: e.target.value })}
                  />
                </CollapsibleContent>
              </Collapsible>

              <div className="space-y-2">
                <span className="text-sm font-medium">Pagamento</span>
                {pays.map((p, i) => (
                  <div key={p.key} className="flex gap-2">
                    <Select
                      value={p.method}
                      onValueChange={(v) =>
                        setPays(
                          pays.map((x, j) => (j === i ? { ...x, method: v as PaymentMethod } : x)),
                        )
                      }
                    >
                      <SelectTrigger className="h-10 flex-1">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {methods.map((m) => (
                          <SelectItem key={m} value={m}>
                            {PAYMENT_LABEL[m]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Input
                      className="h-10 w-28 text-right tabular-nums"
                      inputMode="decimal"
                      placeholder="Valor"
                      value={p.amount}
                      onChange={(e) =>
                        setPays(pays.map((x, j) => (j === i ? { ...x, amount: e.target.value } : x)))
                      }
                    />
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-10 w-10"
                      aria-label="Remover pagamento"
                      disabled={pays.length === 1}
                      onClick={() => setPays(pays.filter((_, j) => j !== i))}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-9"
                    disabled={calc.total <= calc.paid}
                    onClick={() => {
                      const rest = round2(calc.total - calc.paid);
                      const last = pays[pays.length - 1];
                      if (last && !last.amount)
                        setPays(
                          pays.map((x, j) =>
                            j === pays.length - 1 ? { ...x, amount: rest.toFixed(2) } : x,
                          ),
                        );
                      else
                        setPays([
                          ...pays,
                          { key: crypto.randomUUID(), method: "dinheiro", amount: rest.toFixed(2) },
                        ]);
                    }}
                  >
                    Valor em falta
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-9"
                    onClick={() =>
                      setPays([
                        ...pays,
                        { key: crypto.randomUUID(), method: methods[1] ?? "dinheiro", amount: "" },
                      ])
                    }
                  >
                    <Plus className="mr-1 h-3 w-3" /> Dividir pagamento
                  </Button>
                </div>
              </div>
            </div>
          </div>

          {/* Rodapé fixo: total e finalizar sempre à vista */}
          <footer className="space-y-2 border-t border-border bg-surface-muted px-4 py-3">
            <dl className="space-y-0.5 text-sm tabular-nums">
              <div className="flex justify-between text-muted-foreground">
                <dt>Subtotal</dt>
                <dd>{money(calc.subtotal)}</dd>
              </div>
              {calc.discount > 0 && (
                <div className="flex justify-between text-muted-foreground">
                  <dt>Desconto</dt>
                  <dd>− {money(calc.discount)}</dd>
                </div>
              )}
              <div className="flex justify-between text-muted-foreground">
                <dt>Pago</dt>
                <dd>{money(calc.paid)}</dd>
              </div>
              <div className="flex items-baseline justify-between pt-1">
                <dt className="text-base font-semibold">Total</dt>
                <dd className="text-3xl font-bold tracking-tight">{money(calc.total)}</dd>
              </div>
            </dl>
            {calc.change > 0 ? (
              <div className="flex items-center justify-between rounded-lg bg-primary/20 px-3 py-2 text-primary-ink">
                <span className="text-sm font-semibold">Troco</span>
                <span className="text-xl font-bold tabular-nums">{money(calc.change)}</span>
              </div>
            ) : priced.length > 0 && missing > 0 ? (
              <div className="flex items-center justify-between rounded-lg bg-warning/20 px-3 py-2 text-warning-foreground">
                <span className="text-sm font-semibold">Em falta</span>
                <span className="text-xl font-bold tabular-nums">{money(missing)}</span>
              </div>
            ) : null}
            <Button
              className="h-[52px] w-full text-base font-semibold"
              disabled={!calc.ok || discountTooHigh || !!stockProblem || finish.isPending}
              onClick={() => finish.mutate()}
            >
              {finish.isPending ? "A registar…" : `Finalizar ${money(calc.total)}`}
            </Button>
            {finish.isError && !finish.isPending && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  <strong className="font-semibold">A venda não foi registada.</strong>{" "}
                  {retailErrorMessage(finish.error)}
                </span>
              </div>
            )}
            {blockReason && priced.length > 0 && (
              <p className="flex items-center gap-1 text-xs text-destructive" role="status">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" /> {blockReason}
              </p>
            )}
          </footer>
      </>
    );
    return (
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_25rem] xl:grid-cols-[minmax(0,1fr)_27rem]">
        {/* ---------- Produtos ---------- */}
        <section className="min-w-0 space-y-3 pb-24 lg:pb-0">
          <div className="sticky top-0 z-10 -mx-1 space-y-2 bg-background/95 px-1 pb-2 pt-1 backdrop-blur supports-[backdrop-filter]:bg-background/80">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
              <Input
                autoFocus
                className="h-12 rounded-xl bg-surface pl-11 text-base shadow-sm focus-visible:ring-2 focus-visible:ring-primary"
                placeholder="Nome, SKU ou código de barras (Enter adiciona)"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && onSearchEnter()}
                aria-label="Pesquisar produto"
              />
            </div>
            <div className="flex gap-1.5 overflow-x-auto pb-0.5" role="tablist" aria-label="Categorias">
              {[{ id: "all", name: "Todos" }, ...(cats.data ?? []).filter((c) => c.active)].map((c) => (
                <button
                  key={c.id}
                  type="button"
                  role="tab"
                  aria-selected={cat === c.id}
                  onClick={() => setCat(c.id)}
                  className={
                    cat === c.id
                      ? "h-9 shrink-0 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground"
                      : "h-9 shrink-0 rounded-full border border-border bg-surface px-4 text-sm text-muted-foreground hover:border-primary/50 hover:text-foreground"
                  }
                >
                  {c.name}
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground tabular-nums">
              {shown.length} {shown.length === 1 ? "produto" : "produtos"}
            </p>
          </div>
          {shown.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-surface p-8 text-center">
              <SearchX className="mx-auto h-8 w-8 text-muted-foreground" />
              <p className="mt-2 text-sm font-medium">Nenhum produto encontrado.</p>
              {(q || cat !== "all") && (
                <Button
                  variant="link"
                  size="sm"
                  onClick={() => {
                    setQ("");
                    setCat("all");
                  }}
                >
                  Limpar pesquisa e categoria
                </Button>
              )}
            </div>
          ) : (
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
              {shown.map((p) => {
                const s = stock(p.id);
                const n = inCart(p.id);
                const allInCart = s > 0 && n >= s;
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      disabled={s <= 0}
                      onClick={() => add(p.id)}
                      className="relative flex h-full min-h-28 w-full flex-col justify-between gap-2 rounded-xl border border-border bg-surface p-3 text-left shadow-sm transition hover:border-primary hover:shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:bg-surface-muted disabled:opacity-70 disabled:shadow-none"
                    >
                      {n > 0 && (
                        <span className="absolute right-2 top-2 rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground tabular-nums">
                          ×{formatQty(n, locale)}
                        </span>
                      )}
                      <span className="line-clamp-2 pr-8 text-sm font-medium leading-snug">{p.name}</span>
                      <span className="space-y-1">
                        <span className="block text-lg font-semibold leading-none tabular-nums">
                          {money(Number(p.price))}
                        </span>
                        {s <= 0 ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-destructive/10 px-1.5 py-0.5 text-xs font-medium text-destructive">
                            <PackageX className="h-3.5 w-3.5" /> Sem estoque
                          </span>
                        ) : allInCart ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-warning/20 px-1.5 py-0.5 text-xs font-medium text-warning-foreground">
                            <AlertTriangle className="h-3.5 w-3.5" /> Tudo no carrinho
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
                            <Package className="h-3.5 w-3.5" /> {formatQty(s, locale)} {p.unit}
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* ---------- Carrinho ---------- */}
        {isDesktop ? (
          <aside className="flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm lg:sticky lg:top-4 lg:h-[calc(100dvh-7rem)] lg:self-start">
            {cartInner}
          </aside>
        ) : (
          <>
            {/* Telemóvel/tablet (etapa 3): barra fixa com quantidade e total; o carrinho abre num painel inferior. */}
            <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-4px_16px_rgba(24,34,15,0.08)] backdrop-blur">
              <button
                type="button"
                onClick={() => setCartOpen(true)}
                className="flex h-[52px] w-full items-center justify-between gap-3 rounded-xl bg-primary px-4 text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-dark"
                aria-label="Abrir carrinho"
                data-testid="pdv-cart-bar"
              >
                <span className="flex items-center gap-2 text-sm font-semibold">
                  <ShoppingCart className="h-5 w-5" />
                  {priced.length === 0 ? "Carrinho vazio" : `${formatQty(itemCount, locale)} ${itemCount === 1 ? "item" : "itens"}`}
                </span>
                <span className="flex items-center gap-1 text-lg font-bold tabular-nums">
                  {money(calc.total)} <ChevronUp className="h-5 w-5" />
                </span>
              </button>
            </div>
            <Drawer open={cartOpen} onOpenChange={setCartOpen}>
              <DrawerContent className="flex h-[92dvh] max-h-[92dvh] flex-col p-0">
                <DrawerTitle className="sr-only">Carrinho</DrawerTitle>
                <div className="flex min-h-0 flex-1 flex-col">{cartInner}</div>
              </DrawerContent>
            </Drawer>
          </>
        )}
      </div>
    );
  })();

  return (
    <RetailShell
      title="PDV"
      desc="Venda rápida com pagamento dividido, troco e comprovativo."
      allow={[...RETAIL_OPERATOR_ROLES]}
      actions={
        activeUnits.length > 1 ? (
          <Select
            value={unitId}
            onValueChange={(v) => {
              setUnitPick(v);
              saveUnit(v);
              reset();
            }}
          >
            <SelectTrigger className="w-56">
              <SelectValue placeholder="Loja" />
            </SelectTrigger>
            <SelectContent>
              {activeUnits.map((u) => (
                <SelectItem key={u.id} value={u.id}>
                  {u.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : unit ? (
          <Badge variant="secondary">{unit.name}</Badge>
        ) : null
      }
    >
      {body}
      {done && (
        <Dialog open onOpenChange={(o) => !o && setDone(null)}>
          <DialogContent className="sm:max-w-sm">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-primary-ink" /> Venda {done.code} registada
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-2 text-sm tabular-nums">
              <p className="flex items-baseline justify-between">
                <span className="text-muted-foreground">Total</span>
                <strong className="text-xl">{money(done.total)}</strong>
              </p>
              {done.change > 0 && (
                <p className="flex items-baseline justify-between rounded-lg bg-primary/20 px-3 py-2 text-primary-ink">
                  <span className="font-semibold">Troco</span>
                  <strong className="text-2xl">{money(done.change)}</strong>
                </p>
              )}
            </div>
            <DialogFooter className="gap-2">
              <ReceiptButton saleId={done.saleId} sellerName={profile?.full_name ?? null} />
              <Button onClick={() => setDone(null)}>Nova venda</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </RetailShell>
  );
}
