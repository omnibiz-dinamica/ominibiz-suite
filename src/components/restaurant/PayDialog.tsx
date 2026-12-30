import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, ModalBody } from "@/components/ui/dialog";
import { parseMoney } from "@/lib/restaurant/menu";
import { orderErrorMessage, payOrder, type RestaurantOrder } from "@/lib/restaurant/orders-api";
import { PAYMENT_LABEL, changeFor, quickCashAmounts, type PaymentMethod } from "@/lib/restaurant/pos";
import { RESTAURANT_MODAL } from "@/components/restaurant/modal";

/** Registar o pagamento de um pedido "a pagar" (Pedidos e Delivery). Grava pelo RPC restaurant_order_pay. */
export function PayDialog({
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
      <DialogContent size="sm" className={RESTAURANT_MODAL}>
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

