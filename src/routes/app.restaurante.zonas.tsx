import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Clock, Loader2, MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { ModuleGuard } from "@/components/ModuleGuard";
import { StateBox } from "@/components/retail/RetailShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import { formatMoney, useRetailCompany } from "@/lib/retail";
import { mdb } from "@/lib/restaurant/menu-api";
import { menuErrorMessage, parseMoney } from "@/lib/restaurant/menu";
import { ORDERS_QK, useDeliveryZones } from "@/lib/restaurant/orders-api";
import { parsePrefixes, zoneProblem, type DeliveryZone } from "@/lib/restaurant/delivery";
import { RESTAURANT_MODAL } from "@/components/restaurant/modal";

const MANAGER_ROLES = new Set(["manager", "owner", "super_admin"]);

export const Route = createFileRoute("/app/restaurante/zonas")({
  head: () => ({
    meta: [
      { title: "Zonas de entrega · Restaurante · OmniBiz" },
      { name: "description", content: "Zonas de entrega com taxa, pedido mínimo, tempo estimado e códigos postais." },
    ],
  }),
  component: () => (
    <RoleGuard allow={["manager", "owner", "super_admin", "employee"]}>
      <ModuleGuard module="restaurant_delivery_zones">
        <ZonesPage />
      </ModuleGuard>
    </RoleGuard>
  ),
});

type Form = { id?: string; name: string; fee: string; min: string; eta: string; prefixes: string; active: boolean };
const money2 = (n: number) => Number(n).toFixed(2).replace(".", ",");

function ZonesPage() {
  const { currentCompanyId, effectiveRole } = useAuth();
  const isManager = !!effectiveRole && MANAGER_ROLES.has(effectiveRole);
  const company = useRetailCompany();
  const money = (n: number) => formatMoney(n, company.locale, company.currency);
  const qc = useQueryClient();
  const zones = useDeliveryZones();
  const [form, setForm] = useState<Form | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<DeliveryZone | null>(null);
  const invalidate = () => qc.invalidateQueries({ queryKey: [ORDERS_QK] });

  const save = useMutation({
    mutationFn: async (f: Form) => {
      const row = {
        name: f.name.trim(),
        fee: parseMoney(f.fee) ?? 0,
        min_order: f.min.trim() ? (parseMoney(f.min) ?? 0) : 0,
        eta_minutes: f.eta.trim() ? Number(f.eta) : null,
        postal_prefixes: parsePrefixes(f.prefixes),
        active: f.active,
      };
      const { error } = f.id
        ? await mdb("restaurant_delivery_zones").update(row).eq("id", f.id).eq("company_id", currentCompanyId!)
        : await mdb("restaurant_delivery_zones").insert({ ...row, company_id: currentCompanyId, sort_order: (zones.data?.length ?? 0) + 1 });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Zona gravada");
      setForm(null);
      invalidate();
    },
    onError: (e) => setProblem(menuErrorMessage(e)),
  });

  const remove = useMutation({
    mutationFn: async (z: DeliveryZone) => {
      const { error } = await mdb("restaurant_delivery_zones").delete().eq("id", z.id).eq("company_id", currentCompanyId!);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Zona excluída");
      setToDelete(null);
      invalidate();
    },
    onError: (e) => toast.error(menuErrorMessage(e)),
  });

  const submit = () => {
    if (!form) return;
    const p = zoneProblem({
      name: form.name,
      fee: form.fee.trim() ? parseMoney(form.fee) : null,
      min_order: form.min.trim() ? parseMoney(form.min) : 0,
      eta: form.eta,
    });
    setProblem(p);
    if (!p) save.mutate(form);
  };

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Zonas de entrega</h1>
          <p className="text-sm text-muted-foreground">
            A taxa e o pedido mínimo da zona entram sozinhos no PDV. O código postal do cliente escolhe a zona.
          </p>
        </div>
        {isManager && (
          <Button
            onClick={() => {
              setProblem(null);
              setForm({ name: "", fee: "", min: "", eta: "", prefixes: "", active: true });
            }}
          >
            <Plus className="mr-1 h-4 w-4" /> Nova zona
          </Button>
        )}
      </header>

      {zones.isLoading ? (
        <StateBox kind="loading" />
      ) : zones.error ? (
        <StateBox kind="error" text={menuErrorMessage(zones.error)} />
      ) : (zones.data ?? []).length === 0 ? (
        <StateBox kind="empty" text="Sem zonas. Sem zonas, a taxa de entrega é escrita à mão em cada pedido." />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {(zones.data ?? []).map((z) => (
            <li key={z.id} className="rounded-xl border border-border bg-card p-4">
              <div className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-5 w-5 text-primary-ink" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{z.name}</p>
                  <p className="text-sm tabular-nums">
                    Taxa <strong>{money(Number(z.fee))}</strong>
                    {Number(z.min_order) > 0 && <> · mínimo {money(Number(z.min_order))}</>}
                  </p>
                  {z.eta_minutes && (
                    <p className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="h-3.5 w-3.5" /> cerca de {z.eta_minutes} min
                    </p>
                  )}
                </div>
                {!z.active && <Badge variant="secondary">Inativa</Badge>}
                {isManager && (
                  <>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Editar ${z.name}`}
                      onClick={() => {
                        setProblem(null);
                        setForm({
                          id: z.id,
                          name: z.name,
                          fee: money2(z.fee),
                          min: Number(z.min_order) > 0 ? money2(z.min_order) : "",
                          eta: z.eta_minutes ? String(z.eta_minutes) : "",
                          prefixes: (z.postal_prefixes ?? []).join(", "),
                          active: z.active,
                        });
                      }}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" aria-label={`Excluir ${z.name}`} onClick={() => setToDelete(z)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </>
                )}
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {(z.postal_prefixes ?? []).length === 0 ? (
                  <span className="text-xs text-muted-foreground">Sem códigos postais: escolhe-se à mão no PDV.</span>
                ) : (
                  z.postal_prefixes.map((p) => (
                    <span key={p} className="rounded-full border border-border px-2 py-0.5 font-mono text-xs">
                      {p}…
                    </span>
                  ))
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={!!form} onOpenChange={(o) => !o && !save.isPending && setForm(null)}>
        <DialogContent size="sm" className={RESTAURANT_MODAL}>
          <DialogHeader>
            <DialogTitle>{form?.id ? "Editar zona" : "Nova zona"}</DialogTitle>
            <DialogDescription>Ex.: Centro, taxa 2,50, mínimo 15,00, cerca de 30 min.</DialogDescription>
          </DialogHeader>
          {form && (
            <ModalBody className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="z-name">Nome</Label>
                <Input id="z-name" maxLength={80} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="z-fee">Taxa</Label>
                  <Input id="z-fee" inputMode="decimal" className="tabular-nums" placeholder="0,00" value={form.fee} onChange={(e) => setForm({ ...form, fee: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="z-min">Mínimo</Label>
                  <Input id="z-min" inputMode="decimal" className="tabular-nums" placeholder="0,00" value={form.min} onChange={(e) => setForm({ ...form, min: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="z-eta">Minutos</Label>
                  <Input id="z-eta" inputMode="numeric" className="tabular-nums" placeholder="30" value={form.eta} onChange={(e) => setForm({ ...form, eta: e.target.value })} />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="z-pref">Códigos postais (início)</Label>
                <Textarea
                  id="z-pref"
                  rows={3}
                  placeholder="Ex.: 1000, 1050, 1069-0"
                  value={form.prefixes}
                  onChange={(e) => setForm({ ...form, prefixes: e.target.value })}
                />
                <p className="text-xs text-muted-foreground">Separe por vírgulas. Um código do cliente que comece assim cai nesta zona.</p>
              </div>
              <label className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
                <span className="text-sm">Ativa</span>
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
            <AlertDialogTitle>Excluir a zona "{toDelete?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>
              Os pedidos antigos guardam o nome da zona e a taxa cobrada. Se só quer deixar de a usar, desative-a.
            </AlertDialogDescription>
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
