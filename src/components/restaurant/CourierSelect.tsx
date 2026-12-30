import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { assignCourier, orderErrorMessage, type RestaurantOrder } from "@/lib/restaurant/orders-api";
import type { Courier } from "@/lib/restaurant/delivery";

/** Escolher/trocar o entregador de um pedido de entrega (grava pelo RPC, com histórico). */
export function CourierSelect({ order, couriers, onDone }: { order: RestaurantOrder; couriers: Courier[]; onDone: () => void }) {
  const active = couriers.filter((c) => c.active || c.id === order.courier_id);
  const m = useMutation({
    mutationFn: (id: string | null) => assignCourier(order.id, id),
    onSuccess: (r) => {
      toast.success(r?.courier ? `Entregador: ${r.courier}` : "Entregador retirado");
      onDone();
    },
    onError: (e) => {
      toast.error(orderErrorMessage(e));
      onDone();
    },
  });
  return (
    <Select value={order.courier_id ?? "none"} onValueChange={(v) => m.mutate(v === "none" ? null : v)} disabled={m.isPending}>
      <SelectTrigger className="h-10" aria-label={`Entregador do pedido ${order.number}`}>
        <SelectValue placeholder="Entregador" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="none">Sem entregador</SelectItem>
        {active.map((c) => (
          <SelectItem key={c.id} value={c.id}>
            {c.name}
            {!c.active ? " (inativo)" : ""}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
