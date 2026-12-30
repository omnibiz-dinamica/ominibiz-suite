/**
 * Restaurante · Etapa 5 (30/12/2026) — Mesas.
 * Mapa de mesas, abrir mesa, rondas (pedidos de canal "mesa" lançados no PDV),
 * conta da mesa e fecho com divisão e vários pagamentos. As regras críticas
 * estão no banco (restaurant_table_open / restaurant_table_close).
 */
import { useMemo, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Armchair, Clock, Layers, Loader2, Pencil, Plus, Printer, Receipt, Settings2, Trash2, Users, X } from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { ModuleGuard } from "@/components/ModuleGuard";
import { StateBox } from "@/components/retail/RetailShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, ModalBody } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth";
import { formatMoney, useRetailCompany } from "@/lib/retail";
import { mdb } from "@/lib/restaurant/menu-api";
import { parseMoney } from "@/lib/restaurant/menu";
import { PAYMENT_LABEL, STATUS_LABEL, paymentMethodsFor, type PaymentMethod } from "@/lib/restaurant/pos";
import {
  ORDERS_QK,
  closeTable,
  openTable,
  orderErrorMessage,
  tableErrorMessage,
  useOrderItems,
  useSessionOrders,
  useTableSessions,
  useTables,
  type RestaurantOrder,
} from "@/lib/restaurant/orders-api";
import {
  MAX_BULK_TABLES,
  billFor,
  bulkTableNames,
  bulkTablesProblem,
  nextTableNumber,
  paymentsSummary,
  splitEqual,
  tableProblem,
  tableTiles,
  type RestaurantTable,
  type TableSession,
} from "@/lib/restaurant/tables";
import { itemDetails } from "@/lib/restaurant/receipt";
import { printTableBill } from "@/lib/restaurant/print";
import { RESTAURANT_MODAL } from "@/components/restaurant/modal";

const MANAGER_ROLES = new Set(["manager", "owner", "super_admin"]);

export const Route = createFileRoute("/app/restaurante/mesas")({
  head: () => ({
    meta: [
      { title: "Mesas · Restaurante · OmniBiz" },
      { name: "description", content: "Mapa de mesas, rondas por mesa e fecho de conta com divisão." },
    ],
  }),
  component: () => (
    <RoleGuard allow={["manager", "owner", "super_admin", "employee"]}>
      <ModuleGuard module="restaurant_tables">
        <ModuleGuard module="restaurant_orders">
          <TablesPage />
        </ModuleGuard>
      </ModuleGuard>
    </RoleGuard>
  ),
});

const minutesSince = (iso: string) => Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
const fmtMinutes = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}`);

function TablesPage() {
  const { effectiveRole } = useAuth();
  const isManager = !!effectiveRole && MANAGER_ROLES.has(effectiveRole);
  const company = useRetailCompany();
  const money = (n: number) => formatMoney(n, company.locale, company.currency);
  const tables = useTables();
  const sessions = useTableSessions();
  const openSessions = (sessions.data ?? []).filter((s) => s.status === "aberta");
  const sessionOrders = useSessionOrders(openSessions.map((s) => s.id));
  const [opening, setOpening] = useState<RestaurantTable | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const [managing, setManaging] = useState(false);

  const tiles = tableTiles(tables.data ?? [], sessions.data ?? []);
  const areas = useMemo(() => {
    const m = new Map<string, typeof tiles>();
    for (const t of tiles) {
      const k = t.table.area?.trim() || "";
      m.set(k, [...(m.get(k) ?? []), t]);
    }
    return [...m.entries()];
  }, [tiles]);
  const viewingSession = openSessions.find((s) => s.id === viewing) ?? null;
  const busy = openSessions.length;

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Mesas</h1>
          <p className="text-sm text-muted-foreground">
            Toque numa mesa livre para a abrir. As rondas lançam-se no PDV e a conta fecha-se aqui.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {tiles.length > 0 && (
            <Badge variant="outline" className="h-9 px-3 text-sm tabular-nums">
              {busy} ocupada{busy === 1 ? "" : "s"} · {tiles.length - busy} livre{tiles.length - busy === 1 ? "" : "s"}
            </Badge>
          )}
          {isManager && (
            <Button variant="outline" onClick={() => setManaging(true)}>
              <Settings2 className="mr-1 h-4 w-4" /> Gerir mesas
            </Button>
          )}
        </div>
      </header>

      {tables.isLoading || sessions.isLoading ? (
        <StateBox kind="loading" />
      ) : tables.error || sessions.error ? (
        <StateBox kind="error" text={tableErrorMessage(tables.error || sessions.error)} />
      ) : tiles.length === 0 ? (
        <StateBox
          kind="empty"
          text={isManager ? "Ainda não há mesas. Em “Gerir mesas” pode criar uma a uma ou gerar várias de uma vez." : "Ainda não há mesas. Um gestor tem de as criar."}
        />
      ) : (
        areas.map(([area, list]) => (
          <section key={area || "_"} className="space-y-2">
            {areas.length > 1 && <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{area || "Sem área"}</h2>}
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
              {list.map(({ table, session }) => {
                const bill = session ? billFor(sessionOrders.data ?? [], session.id) : null;
                return (
                  <li key={table.id}>
                    <button
                      type="button"
                      onClick={() => (session ? setViewing(session.id) : setOpening(table))}
                      className={cn(
                        "flex h-full min-h-[120px] w-full flex-col gap-1 rounded-2xl border-2 p-3 text-left shadow-sm transition active:scale-[0.97]",
                        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2",
                        session ? "border-primary bg-primary/10" : "border-border bg-card hover:border-primary/50",
                      )}
                      aria-label={`${table.name}, ${session ? "ocupada" : "livre"}`}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="text-lg font-bold leading-tight">{table.name}</span>
                        <Armchair className={cn("h-5 w-5", session ? "text-primary-ink" : "text-muted-foreground")} />
                      </span>
                      {session ? (
                        <>
                          <span className="text-xs text-muted-foreground">
                            <Clock className="mr-1 inline h-3 w-3" />
                            {fmtMinutes(minutesSince(session.opened_at))}
                            {session.guests ? ` · ${session.guests} pess.` : ""}
                          </span>
                          {session.customer_name && <span className="truncate text-xs">{session.customer_name}</span>}
                          <span className="mt-auto flex items-end justify-between gap-1">
                            <span className="text-base font-bold tabular-nums">{money(bill?.total ?? 0)}</span>
                            {!!bill?.pending && (
                              <Badge className="bg-amber-500 text-white hover:bg-amber-500">{bill.pending} por servir</Badge>
                            )}
                          </span>
                        </>
                      ) : (
                        <>
                          <span className="text-xs text-muted-foreground">{table.seats ? `${table.seats} lugares` : " "}</span>
                          <span className="mt-auto text-sm font-medium text-muted-foreground">Livre</span>
                        </>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}

      <OpenTableDialog table={opening} onClose={() => setOpening(null)} onOpened={(id) => setViewing(id)} />
      <SessionDialog
        session={viewingSession}
        orders={viewingSession ? billFor(sessionOrders.data ?? [], viewingSession.id).orders : []}
        money={money}
        onClose={() => setViewing(null)}
      />
      {isManager && <ManageTablesDialog open={managing} tables={tables.data ?? []} onClose={() => setManaging(false)} />}
    </div>
  );
}

/* ------------------------------------------------------------------ abrir mesa */
function OpenTableDialog({ table, onClose, onOpened }: { table: RestaurantTable | null; onClose: () => void; onOpened: (sessionId: string) => void }) {
  const qc = useQueryClient();
  const [guests, setGuests] = useState("");
  const [name, setName] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const mut = useMutation({
    mutationFn: () => openTable(table!.id, guests.trim() ? Number(guests) : null, name.trim()),
    onSuccess: (r) => {
      toast.success(r.already_open ? "Esta mesa já estava aberta" : `${table?.name} aberta`);
      qc.invalidateQueries({ queryKey: [ORDERS_QK] });
      setGuests("");
      setName("");
      onClose();
      onOpened(r.session_id);
    },
    onError: (e) => setProblem(tableErrorMessage(e)),
  });
  const submit = () => {
    if (guests.trim() && (!/^\d+$/.test(guests.trim()) || Number(guests) < 1 || Number(guests) > 99)) return setProblem("Pessoas: um número de 1 a 99.");
    if (name.length > 120) return setProblem("O nome pode ter no máximo 120 caracteres.");
    setProblem(null);
    mut.mutate();
  };
  return (
    <Dialog open={!!table} onOpenChange={(o) => !o && !mut.isPending && onClose()}>
      <DialogContent size="sm" className={RESTAURANT_MODAL}>
        <DialogHeader>
          <DialogTitle>Abrir {table?.name}</DialogTitle>
          <DialogDescription>Os dois campos são opcionais.</DialogDescription>
        </DialogHeader>
        <ModalBody className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="mesa-pessoas">Pessoas</Label>
            <Input
              id="mesa-pessoas"
              inputMode="numeric"
              className="h-12 text-base"
              value={guests}
              placeholder={table?.seats ? String(table.seats) : ""}
              onChange={(e) => {
                setGuests(e.target.value);
                setProblem(null);
              }}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="mesa-nome">Nome (reserva ou cliente)</Label>
            <Input
              id="mesa-nome"
              className="h-12 text-base"
              value={name}
              maxLength={120}
              onChange={(e) => {
                setName(e.target.value);
                setProblem(null);
              }}
            />
          </div>
          {problem && <p role="alert" className="text-sm text-destructive">{problem}</p>}
        </ModalBody>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={mut.isPending}>
            Cancelar
          </Button>
          <Button onClick={submit} disabled={mut.isPending} className="h-11">
            {mut.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Abrir mesa
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ conta da mesa */
function SessionDialog({
  session,
  orders,
  money,
  onClose,
}: {
  session: TableSession | null;
  orders: RestaurantOrder[];
  money: (n: number) => string;
  onClose: () => void;
}) {
  const { currentCompanyId } = useAuth();
  const company = useRetailCompany();
  const items = useOrderItems(orders.map((o) => o.id));
  const [closing, setClosing] = useState(false);
  const bill = session ? billFor(orders, session.id) : null;
  const print = () =>
    session &&
    void printTableBill({ sessionId: session.id, companyId: currentCompanyId!, money, locale: company.locale }).catch((e) => toast.error(orderErrorMessage(e)));

  return (
    <>
      <Dialog open={!!session && !closing} onOpenChange={(o) => !o && onClose()}>
        <DialogContent className={cn(RESTAURANT_MODAL, "sm:max-w-lg")}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Armchair className="h-5 w-5 text-primary-ink" /> {session?.table_name}
            </DialogTitle>
            <DialogDescription>
              Aberta há {session ? fmtMinutes(minutesSince(session.opened_at)) : ""}
              {session?.guests ? ` · ${session.guests} pessoa${session.guests === 1 ? "" : "s"}` : ""}
              {session?.customer_name ? ` · ${session.customer_name}` : ""}
            </DialogDescription>
          </DialogHeader>
          <ModalBody className="max-h-[55dvh] space-y-3 overflow-y-auto">
            {orders.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
                Ainda sem pedidos. Use “Adicionar ronda”.
              </p>
            ) : (
              <ul className="space-y-2">
                {orders.map((o) => (
                  <li key={o.id} className={cn("rounded-lg border border-border p-3", o.status === "cancelado" && "opacity-60")}>
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="font-semibold">Pedido nº {o.number}</span>
                      <span className="flex items-center gap-2">
                        <Badge variant={o.status === "entregue" ? "secondary" : o.status === "cancelado" ? "outline" : "default"}>
                          {o.status === "entregue" ? "Servido" : STATUS_LABEL[o.status]}
                        </Badge>
                        <span className={cn("font-semibold tabular-nums", o.status === "cancelado" && "line-through")}>{money(Number(o.total))}</span>
                      </span>
                    </div>
                    <ul className="mt-1 space-y-0.5 text-sm">
                      {(items.data ?? [])
                        .filter((i) => i.order_id === o.id)
                        .map((i) => {
                          const det = itemDetails(i);
                          return (
                            <li key={i.id}>
                              <span className="font-medium tabular-nums">{i.quantity}×</span> {i.name}
                              {det && <span className="text-muted-foreground"> · {det}</span>}
                            </li>
                          );
                        })}
                    </ul>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex items-baseline justify-between border-t border-border pt-3">
              <span className="text-sm text-muted-foreground">Total da mesa</span>
              <span className="text-2xl font-bold tabular-nums">{money(bill?.total ?? 0)}</span>
            </div>
            {!!bill?.pending && (
              <p className="rounded-lg bg-amber-500/10 p-2 text-sm">
                {bill.pending} pedido{bill.pending === 1 ? "" : "s"} por servir. A conta só fecha depois de servir (em Pedidos ou na Cozinha) ou cancelar.
              </p>
            )}
          </ModalBody>
          <DialogFooter className="flex-col gap-2 sm:flex-row">
            <Button variant="outline" onClick={print} disabled={!session}>
              <Printer className="mr-1 h-4 w-4" /> Imprimir conta
            </Button>
            <Button asChild variant="outline" className="h-11">
              <Link to="/app/restaurante/pdv" search={{ mesa: session?.id }}>
                <Plus className="mr-1 h-4 w-4" /> Adicionar ronda
              </Link>
            </Button>
            <Button className="h-11" disabled={!session || !!bill?.pending} onClick={() => setClosing(true)}>
              <Receipt className="mr-1 h-4 w-4" /> Fechar conta
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {session && closing && (
        <CloseBillDialog
          session={session}
          total={bill?.total ?? 0}
          money={money}
          onClose={() => setClosing(false)}
          onClosed={() => {
            setClosing(false);
            onClose();
          }}
        />
      )}
    </>
  );
}

/* ------------------------------------------------------------------ fechar conta */
type PayRow = { key: string; method: PaymentMethod; amount: string };

function CloseBillDialog({
  session,
  total,
  money,
  onClose,
  onClosed,
}: {
  session: TableSession;
  total: number;
  money: (n: number) => string;
  onClose: () => void;
  onClosed: () => void;
}) {
  const { currentCompanyId } = useAuth();
  const company = useRetailCompany();
  const qc = useQueryClient();
  const methods = paymentMethodsFor(company.country);
  const toInput = (n: number) => n.toFixed(2).replace(".", ",");
  const [rows, setRows] = useState<PayRow[]>(() => (total > 0 ? [{ key: crypto.randomUUID(), method: "dinheiro", amount: toInput(total) }] : []));
  const [people, setPeople] = useState(String(session.guests && session.guests > 1 ? session.guests : 2));
  const [error, setError] = useState<string | null>(null);
  const payments = rows.map((r) => ({ method: r.method, amount: parseMoney(r.amount) ?? NaN }));
  const sum = paymentsSummary(total, payments);
  const setRow = (key: string, patch: Partial<PayRow>) => {
    setRows((cur) => cur.map((r) => (r.key === key ? { ...r, ...patch } : r)));
    setError(null);
  };
  const split = () => {
    const n = Number(people);
    if (!/^\d+$/.test(people.trim()) || n < 2 || n > 20) return setError("Dividir: um número de 2 a 20.");
    setRows(splitEqual(total, n).map((a) => ({ key: crypto.randomUUID(), method: "dinheiro", amount: toInput(a) })));
    setError(null);
  };
  const close = useMutation({
    mutationFn: () => closeTable(session.id, payments),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: [ORDERS_QK] });
      toast.success(r.change > 0 ? `Conta fechada. Troco: ${money(r.change)}` : "Conta fechada");
      onClosed();
    },
    onError: (e) => setError(tableErrorMessage(e)),
  });
  const problem = sum.problem === "missing" ? `Faltam ${money(sum.missing)}.` : sum.problem;
  return (
    <Dialog open onOpenChange={(o) => !o && !close.isPending && onClose()}>
      <DialogContent className={cn(RESTAURANT_MODAL, "sm:max-w-md")}>
        <DialogHeader>
          <DialogTitle>Fechar conta · {session.table_name}</DialogTitle>
          <DialogDescription>Total: {money(total)}</DialogDescription>
        </DialogHeader>
        <ModalBody className="space-y-3">
          {total > 0 ? (
            <>
              <div className="flex items-end gap-2">
                <div className="flex-1 space-y-1">
                  <Label htmlFor="dividir">Dividir em partes iguais</Label>
                  <Input id="dividir" inputMode="numeric" className="h-11" value={people} onChange={(e) => setPeople(e.target.value)} />
                </div>
                <Button type="button" variant="outline" className="h-11" onClick={split}>
                  <Users className="mr-1 h-4 w-4" /> Dividir
                </Button>
              </div>
              <ul className="space-y-2">
                {rows.map((r, i) => (
                  <li key={r.key} className="space-y-2 rounded-lg border border-border p-2">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium">Pagamento {i + 1}</span>
                      {rows.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-9 w-9"
                          aria-label={`Remover pagamento ${i + 1}`}
                          onClick={() => setRows((cur) => cur.filter((x) => x.key !== r.key))}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {methods.map((m) => (
                        <Button
                          key={m}
                          type="button"
                          size="sm"
                          variant={r.method === m ? "default" : "outline"}
                          className="h-9"
                          onClick={() => setRow(r.key, { method: m })}
                        >
                          {PAYMENT_LABEL[m]}
                        </Button>
                      ))}
                    </div>
                    <Input
                      aria-label={`Valor do pagamento ${i + 1}`}
                      inputMode="decimal"
                      className="h-11 text-base tabular-nums"
                      value={r.amount}
                      onChange={(e) => setRow(r.key, { amount: e.target.value })}
                    />
                  </li>
                ))}
              </ul>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                disabled={rows.length >= 20}
                onClick={() =>
                  setRows((cur) => [...cur, { key: crypto.randomUUID(), method: "cartao", amount: sum.missing > 0 ? toInput(sum.missing) : "" }])
                }
              >
                <Plus className="mr-1 h-4 w-4" /> Outro pagamento
              </Button>
              <div className="space-y-1 rounded-lg bg-surface-muted p-3 text-sm tabular-nums">
                <div className="flex justify-between">
                  <span>Recebido</span>
                  <span>{money(sum.paid)}</span>
                </div>
                {sum.change > 0 && !problem && (
                  <div className="flex justify-between text-base font-semibold">
                    <span>Troco</span>
                    <span>{money(sum.change)}</span>
                  </div>
                )}
              </div>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">A mesa não tem nada a pagar. Fechar liberta a mesa.</p>
          )}
          {(error || (total > 0 && problem)) && (
            <p role="alert" className="text-sm text-destructive">
              {error || problem}
            </p>
          )}
        </ModalBody>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={close.isPending}>
            Voltar
          </Button>
          <Button className="h-11" disabled={close.isPending || (total > 0 && !!problem)} onClick={() => close.mutate()}>
            {close.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Fechar conta
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ gerir mesas (gestores) */
type TableForm = { id?: string; name: string; seats: string; area: string; active: boolean };

function ManageTablesDialog({ open, tables, onClose }: { open: boolean; tables: RestaurantTable[]; onClose: () => void }) {
  const { currentCompanyId } = useAuth();
  const qc = useQueryClient();
  const [form, setForm] = useState<TableForm | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<RestaurantTable | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const invalidate = () => qc.invalidateQueries({ queryKey: [ORDERS_QK] });

  const save = useMutation({
    mutationFn: async (f: TableForm) => {
      const row = { name: f.name.trim(), seats: f.seats.trim() ? Number(f.seats) : null, area: f.area.trim() || null, active: f.active };
      const { error } = f.id
        ? await mdb("restaurant_tables").update(row).eq("id", f.id).eq("company_id", currentCompanyId!)
        : await mdb("restaurant_tables").insert({ ...row, company_id: currentCompanyId, sort_order: tables.length + 1 });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Mesa gravada");
      setForm(null);
      invalidate();
    },
    onError: (e) => setProblem(tableErrorMessage(e)),
  });
  const remove = useMutation({
    mutationFn: async (t: RestaurantTable) => {
      const { error } = await mdb("restaurant_tables").delete().eq("id", t.id).eq("company_id", currentCompanyId!);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Mesa excluída");
      setToDelete(null);
      invalidate();
    },
    onError: (e) => {
      setToDelete(null);
      toast.error(tableErrorMessage(e));
    },
  });
  const submit = () => {
    if (!form) return;
    const p = tableProblem(form);
    setProblem(p);
    if (!p) save.mutate(form);
  };
  const nextName = () => `Mesa ${nextTableNumber(tables.map((t) => t.name))}`;

  return (
    <>
      <Dialog open={open && !form && !bulkOpen} onOpenChange={(o) => !o && onClose()}>
        <DialogContent className={cn(RESTAURANT_MODAL, "sm:max-w-lg")}>
          <DialogHeader>
            <DialogTitle>Gerir mesas</DialogTitle>
            <DialogDescription>Mesas inativas não aparecem no mapa. Mesas com histórico só se podem desativar.</DialogDescription>
          </DialogHeader>
          <ModalBody className="max-h-[55dvh] space-y-2 overflow-y-auto">
            {tables.length === 0 ? (
              <p className="text-sm text-muted-foreground">Sem mesas.</p>
            ) : (
              <ul className="divide-y divide-border rounded-lg border border-border">
                {tables.map((t) => (
                  <li key={t.id} className="flex items-center gap-2 p-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">
                        {t.name} {!t.active && <Badge variant="outline">Inativa</Badge>}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {[t.area, t.seats ? `${t.seats} lugares` : null].filter(Boolean).join(" · ") || "—"}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-10 w-10"
                      aria-label={`Editar ${t.name}`}
                      onClick={() => {
                        setProblem(null);
                        setForm({ id: t.id, name: t.name, seats: t.seats ? String(t.seats) : "", area: t.area ?? "", active: t.active });
                      }}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-10 w-10 text-muted-foreground"
                      aria-label={`Excluir ${t.name}`}
                      onClick={() => setToDelete(t)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </ModalBody>
          <DialogFooter>
            <Button variant="outline" onClick={onClose}>
              Fechar
            </Button>
            <Button variant="outline" onClick={() => setBulkOpen(true)}>
              <Layers className="mr-1 h-4 w-4" /> Gerar várias
            </Button>
            <Button
              onClick={() => {
                setProblem(null);
                setForm({ name: nextName(), seats: "4", area: tables.at(-1)?.area ?? "", active: true });
              }}
            >
              <Plus className="mr-1 h-4 w-4" /> Nova mesa
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={open && !!form} onOpenChange={(o) => !o && !save.isPending && setForm(null)}>
        <DialogContent size="sm" className={RESTAURANT_MODAL}>
          <DialogHeader>
            <DialogTitle>{form?.id ? "Editar mesa" : "Nova mesa"}</DialogTitle>
          </DialogHeader>
          {form && (
            <ModalBody className="space-y-3">
              <div className="space-y-1">
                <Label htmlFor="mesa-nome-f">Nome</Label>
                <Input id="mesa-nome-f" value={form.name} maxLength={40} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label htmlFor="mesa-lugares">Lugares</Label>
                  <Input id="mesa-lugares" inputMode="numeric" value={form.seats} onChange={(e) => setForm({ ...form, seats: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="mesa-area">Área</Label>
                  <Input id="mesa-area" placeholder="Sala, Esplanada…" maxLength={40} value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} />
                </div>
              </div>
              <label className="flex items-center justify-between gap-2 text-sm">
                Ativa
                <Switch checked={form.active} onCheckedChange={(v) => setForm({ ...form, active: v })} />
              </label>
              {problem && <p role="alert" className="text-sm text-destructive">{problem}</p>}
            </ModalBody>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setForm(null)} disabled={save.isPending}>
              Cancelar
            </Button>
            <Button onClick={submit} disabled={save.isPending}>
              {save.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Gravar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {open && bulkOpen && <BulkTablesDialog tables={tables} onClose={() => setBulkOpen(false)} />}

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent className={RESTAURANT_MODAL}>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir {toDelete?.name}?</AlertDialogTitle>
            <AlertDialogDescription>Só é possível se a mesa nunca teve contas. Caso contrário, desative-a.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => toDelete && remove.mutate(toDelete)}>Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

/* ------------------------------------------------------------------ gerar várias mesas */
function BulkTablesDialog({ tables, onClose }: { tables: RestaurantTable[]; onClose: () => void }) {
  const { currentCompanyId } = useAuth();
  const qc = useQueryClient();
  const [f, setF] = useState(() => ({
    prefix: "Mesa",
    count: "10",
    start: String(nextTableNumber(tables.map((t) => t.name))),
    seats: "4",
    area: tables.at(-1)?.area ?? "",
  }));
  const [error, setError] = useState<string | null>(null);
  const problem = bulkTablesProblem(f);
  const plan = problem
    ? null
    : bulkTableNames({ prefix: f.prefix, start: Number(f.start), count: Number(f.count), existing: tables.map((t) => t.name) });
  const set = (patch: Partial<typeof f>) => {
    setF((cur) => {
      const next = { ...cur, ...patch };
      // Mudou o nome base: sugere o próximo número livre desse nome.
      if (patch.prefix !== undefined) next.start = String(nextTableNumber(tables.map((t) => t.name), patch.prefix || "Mesa"));
      return next;
    });
    setError(null);
  };
  const create = useMutation({
    mutationFn: async () => {
      if (!plan || plan.names.length === 0) throw new Error("Não há mesas novas para criar: todos esses nomes já existem.");
      const base = Math.max(0, ...tables.map((t) => t.sort_order));
      const rows = plan.names.map((name, i) => ({
        company_id: currentCompanyId,
        name,
        seats: f.seats.trim() ? Number(f.seats) : null,
        area: f.area.trim() || null,
        active: true,
        sort_order: base + i + 1,
      }));
      // Um único insert: ou entram todas ou nenhuma (o índice único impede nomes repetidos).
      const { error } = await mdb("restaurant_tables").insert(rows);
      if (error) throw error;
      return rows.length;
    },
    onSuccess: (n) => {
      toast.success(`${n} mesa${n === 1 ? "" : "s"} criada${n === 1 ? "" : "s"}`);
      qc.invalidateQueries({ queryKey: [ORDERS_QK] });
      onClose();
    },
    onError: (e) => setError(tableErrorMessage(e)),
  });
  const first = plan?.names[0];
  const last = plan?.names.at(-1);
  return (
    <Dialog open onOpenChange={(o) => !o && !create.isPending && onClose()}>
      <DialogContent size="sm" className={RESTAURANT_MODAL}>
        <DialogHeader>
          <DialogTitle>Gerar várias mesas</DialogTitle>
          <DialogDescription>Cria de uma vez mesas numeradas em sequência.</DialogDescription>
        </DialogHeader>
        <ModalBody className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label htmlFor="bulk-qtd">Quantidade</Label>
              <Input id="bulk-qtd" inputMode="numeric" className="h-11" value={f.count} onChange={(e) => set({ count: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="bulk-inicio">Começar no número</Label>
              <Input id="bulk-inicio" inputMode="numeric" className="h-11" value={f.start} onChange={(e) => set({ start: e.target.value })} />
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="bulk-nome">Nome base</Label>
            <Input id="bulk-nome" className="h-11" maxLength={30} value={f.prefix} onChange={(e) => set({ prefix: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label htmlFor="bulk-lugares">Lugares (cada)</Label>
              <Input id="bulk-lugares" inputMode="numeric" className="h-11" value={f.seats} onChange={(e) => set({ seats: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="bulk-area">Área</Label>
              <Input id="bulk-area" className="h-11" placeholder="Sala, Esplanada…" maxLength={40} value={f.area} onChange={(e) => set({ area: e.target.value })} />
            </div>
          </div>
          {plan && (
            <div className="rounded-lg bg-surface-muted p-3 text-sm">
              {plan.names.length > 0 ? (
                <p>
                  Vai criar <strong>{plan.names.length}</strong> mesa{plan.names.length === 1 ? "" : "s"}
                  {plan.names.length === 1 ? `: ${first}` : `: de ${first} a ${last}`}.
                </p>
              ) : (
                <p>Todos esses nomes já existem. Mude o número inicial.</p>
              )}
              {plan.skipped.length > 0 && (
                <p className="mt-1 text-muted-foreground">
                  Já existe{plan.skipped.length === 1 ? "" : "m"} e fica{plan.skipped.length === 1 ? "" : "m"} de fora: {plan.skipped.slice(0, 6).join(", ")}
                  {plan.skipped.length > 6 ? ` e mais ${plan.skipped.length - 6}` : ""}.
                </p>
              )}
            </div>
          )}
          {(error || problem) && (
            <p role="alert" className="text-sm text-destructive">
              {error || problem}
            </p>
          )}
          <p className="text-xs text-muted-foreground">Máximo de {MAX_BULK_TABLES} mesas de cada vez. Pode editar cada mesa depois.</p>
        </ModalBody>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={create.isPending}>
            Voltar
          </Button>
          <Button className="h-11" disabled={!!problem || !plan?.names.length || create.isPending} onClick={() => create.mutate()}>
            {create.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Criar {plan?.names.length ?? ""} mesa
            {plan?.names.length === 1 ? "" : "s"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
