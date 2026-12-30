import { useEffect, useState } from "react";
import { Bike, Loader2, ShoppingBag, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { parseMoney } from "@/lib/restaurant/menu";
import { minOrderShortfall, zoneForPostal, type DeliveryZone } from "@/lib/restaurant/delivery";
import {
  CHANNEL_LABEL,
  PAYMENT_LABEL,
  changeFor,
  checkoutProblem,
  quickCashAmounts,
  type OrderChannel,
  type PaymentMethod,
} from "@/lib/restaurant/pos";
import { RESTAURANT_MODAL } from "@/components/restaurant/modal";

export type CheckoutValue = {
  channel: OrderChannel;
  customer_name: string;
  customer_phone: string;
  delivery_address: string;
  notes: string;
  discount: number;
  delivery_fee: number;
  zone_id: string | null;
  delivery_postal_code: string;
  payment: { method: PaymentMethod; amount: number } | null;
};

const CHANNEL_ICON = { balcao: Store, levar: ShoppingBag, entrega: Bike } as const;

function Big({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "flex min-h-14 flex-1 items-center justify-center gap-2 rounded-xl border-2 px-3 text-sm font-medium transition active:scale-[0.98]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2",
        selected ? "border-primary bg-primary/15" : "border-border bg-card hover:border-primary/50",
      )}
    >
      {children}
    </button>
  );
}

export function CheckoutDialog({
  open,
  subtotal,
  lineCount,
  canDiscount,
  methods,
  zones = [],
  money,
  saving,
  error,
  onClose,
  onConfirm,
}: {
  open: boolean;
  subtotal: number;
  lineCount: number;
  canDiscount: boolean;
  methods: PaymentMethod[];
  /** Zonas ativas (Etapa 4). Vazio = taxa escrita à mão, como antes. */
  zones?: DeliveryZone[];
  money: (n: number) => string;
  saving: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (v: CheckoutValue) => void;
}) {
  const [channel, setChannel] = useState<OrderChannel>("balcao");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [discountText, setDiscountText] = useState("");
  const [feeText, setFeeText] = useState("");
  const [postal, setPostal] = useState("");
  const [zoneId, setZoneId] = useState<string | null>(null);
  const useZones = zones.length > 0;
  const zone = useZones ? (zones.find((z) => z.id === zoneId) ?? null) : null;
  const [payNow, setPayNow] = useState(true);
  const [method, setMethod] = useState<PaymentMethod>("dinheiro");
  const [receivedText, setReceivedText] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setProblem(null);
  }, [open]);
  // O aviso some assim que o utilizador corrige algum campo (não fica "preso" até confirmar de novo).
  useEffect(() => {
    setProblem(null);
  }, [channel, phone, address, discountText, feeText, payNow, method, receivedText, zoneId, postal]);

  const discount = canDiscount ? Math.min(parseMoney(discountText) ?? 0, subtotal) : 0;
  const fee = channel === "entrega" ? (useZones ? Number(zone?.fee ?? 0) : (parseMoney(feeText) ?? 0)) : 0;
  const shortfall = channel === "entrega" ? minOrderShortfall(zone, subtotal - discount) : 0;
  const total = Math.round((subtotal - discount + fee) * 100) / 100;
  const received = method === "dinheiro" ? (receivedText.trim() ? (parseMoney(receivedText) ?? NaN) : total) : total;
  const change = changeFor(total, received);

  const confirm = () => {
    let p = checkoutProblem({ channel, phone, address, lines: lineCount });
    if (!p && canDiscount && discountText.trim() && parseMoney(discountText) === null) p = "Desconto inválido.";
    if (!p && channel === "entrega" && !useZones && feeText.trim() && parseMoney(feeText) === null) p = "Taxa de entrega inválida.";
    if (!p && channel === "entrega" && useZones && !zone) p = "Escolha a zona de entrega.";
    if (!p && shortfall > 0) p = `Faltam ${money(shortfall)} para o pedido mínimo da zona ${zone?.name ?? ""}.`;
    if (!p && payNow && change === null) p = `O valor recebido não chega para o total (${money(total)}).`;
    setProblem(p);
    if (p) return;
    onConfirm({
      channel,
      customer_name: name.trim(),
      customer_phone: phone.trim(),
      delivery_address: channel === "entrega" ? address.trim() : "",
      notes: notes.trim(),
      discount,
      delivery_fee: fee,
      zone_id: channel === "entrega" && zone ? zone.id : null,
      delivery_postal_code: channel === "entrega" ? postal.trim() : "",
      payment: payNow ? { method, amount: method === "dinheiro" ? received : total } : null,
    });
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent className={cn(RESTAURANT_MODAL, "flex max-h-[94dvh] flex-col gap-0 p-0 sm:max-w-xl")}>
        <DialogHeader className="border-b border-border px-5 py-4">
          <DialogTitle>Cobrar pedido</DialogTitle>
          <DialogDescription>O total final é confirmado pelo sistema a partir do Menu.</DialogDescription>
        </DialogHeader>

        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
          <section className="space-y-2">
            <h3 className="text-sm font-semibold">Tipo de pedido</h3>
            <div className="flex gap-2">
              {(["balcao", "levar", "entrega"] as const).map((c) => {
                const Icon = CHANNEL_ICON[c];
                return (
                  <Big key={c} selected={channel === c} onClick={() => setChannel(c)}>
                    <Icon className="h-5 w-5" /> {CHANNEL_LABEL[c]}
                  </Big>
                );
              })}
            </div>
          </section>

          <section className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="co-name">Nome do cliente</Label>
              <Input id="co-name" className="h-12" maxLength={120} value={name} onChange={(e) => setName(e.target.value)} placeholder="Opcional" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="co-phone">Telefone{channel === "entrega" ? "" : " (opcional)"}</Label>
              <Input id="co-phone" className="h-12" inputMode="tel" maxLength={40} value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
            {channel === "entrega" && (
              <>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="co-address">Morada de entrega</Label>
                  <Textarea id="co-address" rows={2} maxLength={300} value={address} onChange={(e) => setAddress(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="co-postal">Código postal</Label>
                  <Input
                    id="co-postal"
                    className="h-12"
                    maxLength={20}
                    value={postal}
                    placeholder="Ex.: 1000-001"
                    onChange={(e) => {
                      setPostal(e.target.value);
                      const z = zoneForPostal(zones, e.target.value);
                      if (z) setZoneId(z.id);
                    }}
                  />
                </div>
                {useZones ? (
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label>Zona de entrega</Label>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {zones.map((z) => (
                        <Big key={z.id} selected={zoneId === z.id} onClick={() => setZoneId(z.id)}>
                          <span className="flex flex-col leading-tight">
                            <span>{z.name}</span>
                            <span className="text-xs font-normal tabular-nums text-muted-foreground">
                              {money(Number(z.fee))}
                              {z.eta_minutes ? ` · ${z.eta_minutes} min` : ""}
                            </span>
                          </span>
                        </Big>
                      ))}
                    </div>
                    {zone && Number(zone.min_order) > 0 && (
                      <p className={cn("text-xs", shortfall > 0 ? "text-destructive" : "text-muted-foreground")}>
                        Pedido mínimo nesta zona: {money(Number(zone.min_order))}
                        {shortfall > 0 ? ` (faltam ${money(shortfall)})` : ""}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <Label htmlFor="co-fee">Taxa de entrega</Label>
                    <Input id="co-fee" className="h-12 tabular-nums" inputMode="decimal" value={feeText} onChange={(e) => setFeeText(e.target.value)} placeholder="0,00" />
                  </div>
                )}
              </>
            )}
            {canDiscount && (
              <div className="space-y-1.5">
                <Label htmlFor="co-discount">Desconto</Label>
                <Input
                  id="co-discount"
                  className="h-12 tabular-nums"
                  inputMode="decimal"
                  value={discountText}
                  onChange={(e) => setDiscountText(e.target.value)}
                  placeholder="0,00"
                />
              </div>
            )}
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="co-notes">Observação do pedido</Label>
              <Input id="co-notes" className="h-12" maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Opcional" />
            </div>
          </section>

          <section className="space-y-2">
            <h3 className="text-sm font-semibold">Pagamento</h3>
            <div className="flex gap-2">
              <Big selected={payNow} onClick={() => setPayNow(true)}>
                Pagar agora
              </Big>
              <Big selected={!payNow} onClick={() => setPayNow(false)}>
                {channel === "entrega" ? "Pagar na entrega" : "Pagar depois"}
              </Big>
            </div>
            {payNow && (
              <>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {methods.map((m) => (
                    <Big key={m} selected={method === m} onClick={() => setMethod(m)}>
                      {PAYMENT_LABEL[m]}
                    </Big>
                  ))}
                </div>
                {method === "dinheiro" && (
                  <div className="space-y-2 rounded-xl border border-border bg-surface p-3">
                    <Label htmlFor="co-received">Valor recebido</Label>
                    <Input
                      id="co-received"
                      className="h-12 text-lg tabular-nums"
                      inputMode="decimal"
                      value={receivedText}
                      onChange={(e) => setReceivedText(e.target.value)}
                      placeholder={money(total)}
                    />
                    <div className="flex flex-wrap gap-2">
                      {quickCashAmounts(total).map((v) => (
                        <Button key={v} type="button" variant="outline" className="h-12 min-w-20 tabular-nums" onClick={() => setReceivedText(String(v).replace(".", ","))}>
                          {money(v)}
                        </Button>
                      ))}
                    </div>
                    <p className="text-sm">
                      Troco:{" "}
                      <strong className="text-lg tabular-nums">{change === null ? "—" : money(change)}</strong>
                    </p>
                  </div>
                )}
              </>
            )}
          </section>
        </div>

        <div className="border-t border-border bg-background px-5 py-3">
          {(problem || error) && (
            <p role="alert" className="mb-2 text-sm text-destructive">
              {problem || error}
            </p>
          )}
          <dl className="mb-3 space-y-0.5 text-sm tabular-nums">
            <div className="flex justify-between text-muted-foreground">
              <dt>Subtotal</dt>
              <dd>{money(subtotal)}</dd>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-muted-foreground">
                <dt>Desconto</dt>
                <dd>−{money(discount)}</dd>
              </div>
            )}
            {fee > 0 && (
              <div className="flex justify-between text-muted-foreground">
                <dt>Entrega</dt>
                <dd>{money(fee)}</dd>
              </div>
            )}
            <div className="flex justify-between text-lg font-bold">
              <dt>Total</dt>
              <dd>{money(total)}</dd>
            </div>
          </dl>
          <div className="flex gap-2">
            <Button variant="outline" className="h-14 px-5" onClick={onClose} disabled={saving}>
              Voltar
            </Button>
            <Button className="h-14 flex-1 text-base font-semibold" onClick={confirm} disabled={saving}>
              {saving && <Loader2 className="mr-2 h-5 w-5 animate-spin" />} Confirmar pedido
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
