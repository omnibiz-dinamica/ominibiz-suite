import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Bike, Loader2, Pencil, Phone, Plus, Trash2 } from "lucide-react";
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
import { useAuth } from "@/lib/auth";
import { mdb } from "@/lib/restaurant/menu-api";
import { menuErrorMessage } from "@/lib/restaurant/menu";
import { ORDERS_QK, useCouriers, useRecentOrders } from "@/lib/restaurant/orders-api";
import { courierProblem, type Courier } from "@/lib/restaurant/delivery";
import { RESTAURANT_MODAL } from "@/components/restaurant/modal";

const MANAGER_ROLES = new Set(["manager", "owner", "super_admin"]);

export const Route = createFileRoute("/app/restaurante/entregadores")({
  head: () => ({
    meta: [
      { title: "Entregadores · Restaurante · OmniBiz" },
      { name: "description", content: "Entregadores do restaurante: contacto, veículo e entregas em curso." },
    ],
  }),
  component: () => (
    <RoleGuard allow={["manager", "owner", "super_admin", "employee"]}>
      <ModuleGuard module="restaurant_couriers">
        <CouriersPage />
      </ModuleGuard>
    </RoleGuard>
  ),
});

type Form = { id?: string; name: string; phone: string; vehicle: string; active: boolean };

function CouriersPage() {
  const { currentCompanyId, effectiveRole } = useAuth();
  const isManager = !!effectiveRole && MANAGER_ROLES.has(effectiveRole);
  const qc = useQueryClient();
  const couriers = useCouriers();
  const orders = useRecentOrders();
  const [form, setForm] = useState<Form | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<Courier | null>(null);
  const invalidate = () => qc.invalidateQueries({ queryKey: [ORDERS_QK] });

  const onRoute = (id: string) => (orders.data ?? []).filter((o) => o.courier_id === id && o.status === "saiu").length;
  const deliveredToday = (id: string) => (orders.data ?? []).filter((o) => o.courier_id === id && o.status === "entregue").length;

  const save = useMutation({
    mutationFn: async (f: Form) => {
      const row = { name: f.name.trim(), phone: f.phone.trim() || null, vehicle: f.vehicle.trim() || null, active: f.active };
      const { error } = f.id
        ? await mdb("restaurant_couriers").update(row).eq("id", f.id).eq("company_id", currentCompanyId!)
        : await mdb("restaurant_couriers").insert({ ...row, company_id: currentCompanyId });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Entregador gravado");
      setForm(null);
      invalidate();
    },
    onError: (e) => setProblem(menuErrorMessage(e)),
  });

  const remove = useMutation({
    mutationFn: async (c: Courier) => {
      const { error } = await mdb("restaurant_couriers").delete().eq("id", c.id).eq("company_id", currentCompanyId!);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Entregador excluído");
      setToDelete(null);
      invalidate();
    },
    onError: (e) => toast.error(menuErrorMessage(e)),
  });

  const submit = () => {
    if (!form) return;
    const p = courierProblem(form);
    setProblem(p);
    if (!p) save.mutate(form);
  };

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Entregadores</h1>
          <p className="text-sm text-muted-foreground">Quem faz as entregas. Atribua o entregador a cada pedido em Pedidos ou Delivery.</p>
        </div>
        {isManager && (
          <Button
            onClick={() => {
              setProblem(null);
              setForm({ name: "", phone: "", vehicle: "", active: true });
            }}
          >
            <Plus className="mr-1 h-4 w-4" /> Novo entregador
          </Button>
        )}
      </header>

      {couriers.isLoading ? (
        <StateBox kind="loading" />
      ) : couriers.error ? (
        <StateBox kind="error" text={menuErrorMessage(couriers.error)} />
      ) : (couriers.data ?? []).length === 0 ? (
        <StateBox kind="empty" text="Ainda não há entregadores." />
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border bg-card">
          {(couriers.data ?? []).map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <Bike className="h-5 w-5 text-primary-ink" />
              <div className="min-w-0 flex-1">
                <p className="font-medium">{c.name}</p>
                <p className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                  {c.phone && (
                    <a className="flex items-center gap-1 underline-offset-2 hover:underline" href={`tel:${c.phone.replace(/\s+/g, "")}`}>
                      <Phone className="h-3 w-3" /> {c.phone}
                    </a>
                  )}
                  {c.vehicle && <span>{c.vehicle}</span>}
                </p>
              </div>
              <span className="text-xs tabular-nums text-muted-foreground">
                {onRoute(c.id)} em rota · {deliveredToday(c.id)} entregues (24 h)
              </span>
              {!c.active && <Badge variant="secondary">Inativo</Badge>}
              {isManager && (
                <>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Editar ${c.name}`}
                    onClick={() => {
                      setProblem(null);
                      setForm({ id: c.id, name: c.name, phone: c.phone ?? "", vehicle: c.vehicle ?? "", active: c.active });
                    }}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" aria-label={`Excluir ${c.name}`} onClick={() => setToDelete(c)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      <Dialog open={!!form} onOpenChange={(o) => !o && !save.isPending && setForm(null)}>
        <DialogContent size="sm" className={RESTAURANT_MODAL}>
          <DialogHeader>
            <DialogTitle>{form?.id ? "Editar entregador" : "Novo entregador"}</DialogTitle>
            <DialogDescription>Nome, contacto e veículo (opcional).</DialogDescription>
          </DialogHeader>
          {form && (
            <ModalBody className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="c-name">Nome</Label>
                <Input id="c-name" maxLength={80} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="c-phone">Telefone</Label>
                  <Input id="c-phone" inputMode="tel" maxLength={40} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="c-vehicle">Veículo</Label>
                  <Input id="c-vehicle" maxLength={60} placeholder="Ex.: mota 12-AB-34" value={form.vehicle} onChange={(e) => setForm({ ...form, vehicle: e.target.value })} />
                </div>
              </div>
              <label className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
                <span className="text-sm">Ativo</span>
                <Switch checked={form.active} onCheckedChange={(v) => setForm({ ...form, active: v })} />
              </label>
              {problem && (
                <p role="alert" className="text-sm text-destructive">
                  {problem}
                </p>
              )}
            </ModalBody>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setForm(null)} disabled={save.isPending}>
              Cancelar
            </Button>
            <Button onClick={submit} disabled={save.isPending}>
              {save.isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />} Gravar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent className={RESTAURANT_MODAL}>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir "{toDelete?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>Os pedidos antigos mantêm o nome do entregador. Se só deixou de trabalhar, desative-o.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={remove.isPending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={remove.isPending}
              onClick={(e) => {
                e.preventDefault();
                if (toDelete) remove.mutate(toDelete);
              }}
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
