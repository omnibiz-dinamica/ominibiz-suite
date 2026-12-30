import { useEffect, useState } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { modifierGroupProblem, parseMoney, type ModifierGroup, type ModifierOption } from "@/lib/restaurant/menu";
import { cn } from "@/lib/utils";
import { RESTAURANT_MODAL } from "@/components/restaurant/modal";

type OptRow = { id?: string; name: string; price: string; active: boolean };
const money = (n: number) => Number(n).toFixed(2).replace(".", ",");

export function ModifierGroupDialog({
  open,
  group,
  options,
  saving,
  onClose,
  onSave,
}: {
  open: boolean;
  group: ModifierGroup | null;
  options: ModifierOption[];
  saving: boolean;
  onClose: () => void;
  onSave: (g: { name: string; min_select: number; max_select: number; active: boolean }, opts: OptRow[]) => void;
}) {
  const [name, setName] = useState("");
  const [minSel, setMinSel] = useState("0");
  const [maxSel, setMaxSel] = useState("1");
  const [active, setActive] = useState(true);
  const [rows, setRows] = useState<OptRow[]>([]);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(group?.name ?? "");
    setMinSel(String(group?.min_select ?? 0));
    setMaxSel(String(group?.max_select ?? 1));
    setActive(group?.active ?? true);
    setRows(
      group
        ? options
            .filter((o) => o.group_id === group.id)
            .sort((a, b) => a.sort_order - b.sort_order)
            .map((o) => ({ id: o.id, name: o.name, price: money(o.price_delta), active: o.active }))
        : [{ name: "", price: "", active: true }],
    );
    setProblem(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, group?.id]);

  const submit = () => {
    const g = { name, min_select: Number(minSel), max_select: Number(maxSel), active };
    let p = modifierGroupProblem(g);
    const filled = rows.filter((r) => r.name.trim());
    if (!p && filled.length === 0) p = "Adicione pelo menos uma opção.";
    if (!p) {
      const seen = new Set<string>();
      for (const r of filled) {
        const k = r.name.trim().toLowerCase();
        if (seen.has(k)) {
          p = `A opção "${r.name.trim()}" está repetida.`;
          break;
        }
        seen.add(k);
        if (r.price.trim() && parseMoney(r.price) === null) {
          p = `Preço inválido em "${r.name.trim()}".`;
          break;
        }
      }
    }
    setProblem(p);
    if (!p) onSave(g, filled);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent className={cn(RESTAURANT_MODAL, "flex max-h-[92dvh] flex-col gap-0 p-0 sm:max-w-lg")}>
        <DialogHeader className="border-b border-border px-5 py-4">
          <DialogTitle>{group ? "Editar grupo de extras" : "Novo grupo de extras"}</DialogTitle>
          <DialogDescription>Ex.: Bordas (escolher 1), Ingredientes extra (até 5).</DialogDescription>
        </DialogHeader>
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          <div className="space-y-1.5">
            <Label htmlFor="mg-name">Nome do grupo</Label>
            <Input id="mg-name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Bordas" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="mg-min">Mínimo a escolher</Label>
              <Input id="mg-min" type="number" min={0} className="tabular-nums" value={minSel} onChange={(e) => setMinSel(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="mg-max">Máximo a escolher</Label>
              <Input id="mg-max" type="number" min={1} className="tabular-nums" value={maxSel} onChange={(e) => setMaxSel(e.target.value)} />
            </div>
          </div>
          <section className="space-y-2">
            <h3 className="text-sm font-semibold">Opções</h3>
            {rows.map((r, i) => (
              <div key={r.id ?? `n${i}`} className="flex items-center gap-2">
                <Input
                  className="flex-1"
                  value={r.name}
                  maxLength={60}
                  placeholder="Ex.: Catupiry"
                  onChange={(e) => setRows((x) => x.map((o, j) => (j === i ? { ...o, name: e.target.value } : o)))}
                />
                <Input
                  className="w-28 tabular-nums"
                  inputMode="decimal"
                  value={r.price}
                  placeholder="+0,00"
                  aria-label="Acréscimo no preço"
                  onChange={(e) => setRows((x) => x.map((o, j) => (j === i ? { ...o, price: e.target.value } : o)))}
                />
                <Switch
                  aria-label="Opção ativa"
                  checked={r.active}
                  onCheckedChange={(v) => setRows((x) => x.map((o, j) => (j === i ? { ...o, active: v } : o)))}
                />
                <Button type="button" variant="ghost" size="icon" aria-label="Remover opção" onClick={() => setRows((x) => x.filter((_, j) => j !== i))}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
            <Button type="button" variant="outline" size="sm" onClick={() => setRows((x) => [...x, { name: "", price: "", active: true }])}>
              <Plus className="mr-1 h-4 w-4" /> Opção
            </Button>
          </section>
          <label className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
            <span className="text-sm">Grupo ativo</span>
            <Switch checked={active} onCheckedChange={setActive} />
          </label>
        </div>
        <div className="border-t border-border bg-background px-5 py-3">
          {problem && (
            <p role="alert" className="mb-2 text-sm text-destructive">
              {problem}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose} disabled={saving}>
              Cancelar
            </Button>
            <Button onClick={submit} disabled={saving}>
              {saving && <Loader2 className="mr-1 h-4 w-4 animate-spin" />} Gravar
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
