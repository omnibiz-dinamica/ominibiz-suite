import { useEffect, useMemo, useState } from "react";
import { Check, Minus, Pizza, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { menuPhotoUrl } from "@/lib/restaurant/menu-api";
import type { MenuItem } from "@/lib/restaurant/menu";
import {
  halfCandidates,
  itemGroups,
  itemSizes,
  lineUnitPrice,
  selectionProblem,
  type CartLine,
  type MenuData,
} from "@/lib/restaurant/pos";

/** Botão grande de escolha (touch): mínimo 56px de altura. */
function Choice({
  selected,
  onClick,
  children,
  className,
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        "relative flex min-h-14 items-center justify-center gap-2 rounded-xl border-2 px-3 py-2 text-sm font-medium transition active:scale-[0.98]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2",
        selected ? "border-primary bg-primary/15 text-foreground" : "border-border bg-card hover:border-primary/50",
        className,
      )}
    >
      {selected && <Check className="absolute right-2 top-2 h-4 w-4 text-primary-ink" />}
      {children}
    </button>
  );
}

export function ItemConfigurator({
  item,
  menu,
  money,
  onClose,
  onAdd,
}: {
  item: MenuItem | null;
  menu: MenuData;
  money: (n: number) => string;
  onClose: () => void;
  onAdd: (line: Omit<CartLine, "key">) => void;
}) {
  const [sizeId, setSizeId] = useState<string | null>(null);
  const [half, setHalf] = useState(false);
  const [halfItemId, setHalfItemId] = useState<string | null>(null);
  const [optionIds, setOptionIds] = useState<string[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState("");
  const [tried, setTried] = useState(false);

  const sizes = useMemo(() => (item ? itemSizes(menu.sizes, item.id) : []), [item, menu.sizes]);
  const groups = useMemo(() => (item ? itemGroups(menu, item.id) : []), [item, menu]);
  const sizeName = sizes.find((s) => s.id === sizeId)?.name ?? null;
  const candidates = useMemo(() => (item && half ? halfCandidates(menu, item.id, sizeName) : []), [item, half, menu, sizeName]);

  useEffect(() => {
    if (!item) return;
    const s = itemSizes(menu.sizes, item.id);
    setSizeId(s.length === 1 ? s[0].id : null);
    setHalf(false);
    setHalfItemId(null);
    setOptionIds([]);
    setQuantity(1);
    setNotes("");
    setTried(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id]);

  // Ao mudar de tamanho, a outra metade pode deixar de existir nesse tamanho.
  useEffect(() => {
    if (halfItemId && !candidates.some((c) => c.id === halfItemId)) setHalfItemId(null);
  }, [candidates, halfItemId]);

  if (!item) return null;

  const problem = (() => {
    if (sizes.length && !sizeId) return "Escolha o tamanho.";
    if (half && !halfItemId) return "Escolha a outra metade.";
    return selectionProblem(menu, item.id, optionIds);
  })();
  const unit = lineUnitPrice(menu, { itemId: item.id, sizeId, halfItemId: half ? halfItemId : null, optionIds });

  const toggleOption = (groupId: string, optionId: string, max: number) => {
    setOptionIds((cur) => {
      const inGroup = groups.find((g) => g.group.id === groupId)?.options.map((o) => o.id) ?? [];
      if (cur.includes(optionId)) return cur.filter((x) => x !== optionId);
      if (max === 1) return [...cur.filter((x) => !inGroup.includes(x)), optionId];
      const count = cur.filter((x) => inGroup.includes(x)).length;
      return count >= max ? cur : [...cur, optionId];
    });
  };

  const submit = () => {
    setTried(true);
    if (problem || unit == null) return;
    onAdd({ itemId: item.id, sizeId, halfItemId: half ? halfItemId : null, optionIds, quantity, notes: notes.slice(0, 200) });
  };

  const photo = menuPhotoUrl(item.photo_path);

  return (
    <Dialog open={!!item} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[94dvh] flex-col gap-0 p-0 sm:max-w-2xl">
        <DialogHeader className="flex-row items-center gap-3 space-y-0 border-b border-border px-5 py-4 text-left">
          <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-surface-muted">
            {photo ? (
              <img src={photo} alt="" className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full items-center justify-center text-muted-foreground">
                <Pizza className="h-6 w-6 opacity-60" />
              </div>
            )}
          </div>
          <div className="min-w-0">
            <DialogTitle className="text-lg">{item.name}</DialogTitle>
            <DialogDescription className="line-clamp-2">{item.description || "Personalize e adicione ao pedido."}</DialogDescription>
          </div>
        </DialogHeader>

        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
          {sizes.length > 0 && (
            <section className="space-y-2">
              <h3 className="text-sm font-semibold">Tamanho</h3>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {sizes.map((s) => (
                  <Choice key={s.id} selected={sizeId === s.id} onClick={() => setSizeId(s.id)} className="flex-col">
                    <span>{s.name}</span>
                    <span className="text-xs tabular-nums text-muted-foreground">{money(Number(s.price))}</span>
                  </Choice>
                ))}
              </div>
            </section>
          )}

          {item.allow_half && (
            <section className="space-y-2">
              <h3 className="text-sm font-semibold">Sabores</h3>
              <div className="grid grid-cols-2 gap-2">
                <Choice selected={!half} onClick={() => setHalf(false)}>
                  Inteira
                </Choice>
                <Choice selected={half} onClick={() => setHalf(true)}>
                  Meio a meio
                </Choice>
              </div>
              {half &&
                (sizes.length > 0 && !sizeId ? (
                  <p className="text-sm text-muted-foreground">Escolha primeiro o tamanho.</p>
                ) : candidates.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Nenhuma outra pizza meio a meio neste tamanho.</p>
                ) : (
                  <div className="grid grid-cols-2 gap-2 pt-1 sm:grid-cols-3">
                    {candidates.map((c) => (
                      <Choice key={c.id} selected={halfItemId === c.id} onClick={() => setHalfItemId(c.id)} className="justify-start text-left">
                        <span className="line-clamp-2">½ {c.name}</span>
                      </Choice>
                    ))}
                  </div>
                ))}
            </section>
          )}

          {groups.map(({ group, options }) => {
            const chosen = options.filter((o) => optionIds.includes(o.id)).length;
            const hint =
              group.min_select === 0
                ? `Opcional · até ${group.max_select}`
                : group.min_select === group.max_select
                  ? `Escolha ${group.min_select}`
                  : `Escolha ${group.min_select} a ${group.max_select}`;
            return (
              <section key={group.id} className="space-y-2">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-sm font-semibold">{group.name}</h3>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {hint} · {chosen}/{group.max_select}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {options.map((o) => (
                    <Choice
                      key={o.id}
                      selected={optionIds.includes(o.id)}
                      onClick={() => toggleOption(group.id, o.id, group.max_select)}
                      className="flex-col"
                    >
                      <span>{o.name}</span>
                      {Number(o.price_delta) > 0 && <span className="text-xs tabular-nums text-muted-foreground">+{money(Number(o.price_delta))}</span>}
                    </Choice>
                  ))}
                </div>
              </section>
            );
          })}

          <section className="grid gap-4 sm:grid-cols-[auto_1fr] sm:items-end">
            <div className="space-y-2">
              <h3 className="text-sm font-semibold">Quantidade</h3>
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" className="h-14 w-14" aria-label="Menos" onClick={() => setQuantity((q) => Math.max(1, q - 1))}>
                  <Minus className="h-5 w-5" />
                </Button>
                <span className="w-10 text-center text-xl font-semibold tabular-nums" aria-live="polite">
                  {quantity}
                </span>
                <Button type="button" variant="outline" className="h-14 w-14" aria-label="Mais" onClick={() => setQuantity((q) => Math.min(99, q + 1))}>
                  <Plus className="h-5 w-5" />
                </Button>
              </div>
            </div>
            <div className="space-y-2">
              <h3 className="text-sm font-semibold">Observação</h3>
              <Input className="h-14" maxLength={200} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ex.: sem cebola" />
            </div>
          </section>
        </div>

        <div className="border-t border-border bg-background px-5 py-3">
          {tried && problem && (
            <p role="alert" className="mb-2 text-sm text-destructive">
              {problem}
            </p>
          )}
          <div className="flex gap-2">
            <Button variant="outline" className="h-14 px-5" onClick={onClose}>
              Cancelar
            </Button>
            <Button className="h-14 flex-1 text-base font-semibold" onClick={submit}>
              Adicionar
              {unit != null && !problem && <span className="ml-2 tabular-nums">{money(unit * quantity)}</span>}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** true quando o produto precisa de ecrã de montagem (tamanhos, meio a meio ou extras). */
export function needsConfigurator(menu: MenuData, item: MenuItem): boolean {
  return itemSizes(menu.sizes, item.id).length > 1 || item.allow_half || itemGroups(menu, item.id).length > 0;
}
