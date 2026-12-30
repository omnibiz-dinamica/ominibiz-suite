import { useEffect, useMemo, useRef, useState } from "react";
import { ImagePlus, Loader2, Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  menuItemProblem,
  menuPhotoProblem,
  type MenuCategory,
  type MenuItem,
  type MenuSize,
  type ModifierGroup,
} from "@/lib/restaurant/menu";
import { menuPhotoUrl, type SaveItemInput } from "@/lib/restaurant/menu-api";
import { MenuPhoto } from "@/components/restaurant/MenuPhoto";
import { cn } from "@/lib/utils";
import { RESTAURANT_MODAL } from "@/components/restaurant/modal";

type SizeRow = { id?: string; name: string; price: string };

const money = (n: number | null | undefined) => (n == null ? "" : String(Number(n).toFixed(2)).replace(".", ","));

export function MenuItemDialog({
  open,
  item,
  categories,
  sizes,
  groups,
  linkedGroupIds,
  saving,
  onClose,
  onSave,
  onDelete,
}: {
  open: boolean;
  item: MenuItem | null;
  categories: MenuCategory[];
  sizes: MenuSize[];
  groups: ModifierGroup[];
  linkedGroupIds: string[];
  saving: boolean;
  onClose: () => void;
  onDelete?: () => void;
  onSave: (v: Omit<SaveItemInput, "companyId" | "existing" | "existingSizes" | "existingGroupIds">) => void;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState<string>("none");
  const [price, setPrice] = useState("");
  const [isPizza, setIsPizza] = useState(false);
  const [allowHalf, setAllowHalf] = useState(false);
  const [active, setActive] = useState(true);
  const [sizeRows, setSizeRows] = useState<SizeRow[]>([]);
  const [groupIds, setGroupIds] = useState<string[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setName(item?.name ?? "");
    setDescription(item?.description ?? "");
    setCategoryId(item?.category_id ?? "none");
    setPrice(item ? money(item.price) : "");
    setIsPizza(item?.is_pizza ?? false);
    setAllowHalf(item?.allow_half ?? false);
    setActive(item?.active ?? true);
    setSizeRows(item ? sizes.filter((s) => s.item_id === item.id).sort((a, b) => a.sort_order - b.sort_order).map((s) => ({ id: s.id, name: s.name, price: money(s.price) })) : []);
    setGroupIds(linkedGroupIds);
    setFile(null);
    setRemovePhoto(false);
    setProblem(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, item?.id]);

  const previewUrl = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => void (previewUrl && URL.revokeObjectURL(previewUrl)), [previewUrl]);
  const shownPhoto = previewUrl ?? (removePhoto ? null : menuPhotoUrl(item?.photo_path));

  const submit = () => {
    const form = { name, description, price, is_pizza: isPizza, allow_half: allowHalf, sizes: sizeRows };
    const p = menuItemProblem(form);
    setProblem(p);
    if (p) return;
    onSave({
      form: { ...form, category_id: categoryId === "none" ? null : categoryId, active },
      groupIds,
      photo: { file, remove: removePhoto },
    });
  };

  const pickFile = (f: File | undefined) => {
    if (!f) return;
    const p = menuPhotoProblem(f);
    if (p) {
      setProblem(p);
      return;
    }
    setProblem(null);
    setFile(f);
    setRemovePhoto(false);
  };

  const hasSizes = sizeRows.length > 0;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent className={cn(RESTAURANT_MODAL, "flex max-h-[92dvh] flex-col gap-0 p-0 sm:max-w-2xl")}>
        <DialogHeader className="border-b border-border px-5 py-4">
          <DialogTitle>{item ? "Editar produto" : "Novo produto"}</DialogTitle>
          <DialogDescription>A foto aparece no botão do produto no PDV e no cardápio.</DialogDescription>
        </DialogHeader>

        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
          <section className="grid gap-4 sm:grid-cols-[160px_1fr]">
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl border border-dashed border-border bg-surface-muted text-muted-foreground transition hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                aria-label={shownPhoto ? "Trocar foto" : "Adicionar foto"}
              >
                {shownPhoto ? (
                  <MenuPhoto src={shownPhoto} isPizza={isPizza} loading="eager" />
                ) : (
                  <span className="flex flex-col items-center gap-1 text-xs">
                    <ImagePlus className="h-7 w-7 opacity-70" /> Adicionar foto
                  </span>
                )}
              </button>
              <input
                ref={inputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  pickFile(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
              {shownPhoto && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="w-full text-muted-foreground"
                  onClick={() => {
                    setFile(null);
                    setRemovePhoto(true);
                  }}
                >
                  <X className="mr-1 h-4 w-4" /> Remover foto
                </Button>
              )}
            </div>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="mi-name">Nome</Label>
                <Input id="mi-name" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Margherita" />
              </div>
              <div className="space-y-1.5">
                <Label>Categoria</Label>
                <Select value={categoryId} onValueChange={setCategoryId}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Sem categoria</SelectItem>
                    {categories.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                        {!c.active ? " (inativa)" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="mi-desc">Descrição</Label>
                <Textarea
                  id="mi-desc"
                  rows={2}
                  maxLength={500}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Ingredientes ou detalhes (opcional)"
                />
              </div>
            </div>
          </section>

          <section className="space-y-3">
            <h3 className="text-sm font-semibold">Preço e tamanhos</h3>
            {!hasSizes && (
              <div className="max-w-[200px] space-y-1.5">
                <Label htmlFor="mi-price">Preço</Label>
                <Input id="mi-price" inputMode="decimal" className="tabular-nums" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="0,00" />
              </div>
            )}
            {sizeRows.map((s, i) => (
              <div key={s.id ?? `n${i}`} className="flex items-end gap-2">
                <div className="flex-1 space-y-1.5">
                  {i === 0 && <Label>Tamanho</Label>}
                  <Input
                    value={s.name}
                    maxLength={40}
                    placeholder="Ex.: Média"
                    onChange={(e) => setSizeRows((r) => r.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))}
                  />
                </div>
                <div className="w-32 space-y-1.5">
                  {i === 0 && <Label>Preço</Label>}
                  <Input
                    inputMode="decimal"
                    className="tabular-nums"
                    value={s.price}
                    placeholder="0,00"
                    onChange={(e) => setSizeRows((r) => r.map((x, j) => (j === i ? { ...x, price: e.target.value } : x)))}
                  />
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Remover tamanho ${s.name || i + 1}`}
                  onClick={() => setSizeRows((r) => r.filter((_, j) => j !== i))}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
            <Button type="button" variant="outline" size="sm" onClick={() => setSizeRows((r) => [...r, { name: "", price: "" }])}>
              <Plus className="mr-1 h-4 w-4" /> {hasSizes ? "Outro tamanho" : "Usar tamanhos (P, M, G…)"}
            </Button>
          </section>

          <section className="space-y-3">
            <h3 className="text-sm font-semibold">Pizza</h3>
            <label className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
              <span className="text-sm">É uma pizza</span>
              <Switch
                checked={isPizza}
                onCheckedChange={(v) => {
                  setIsPizza(v);
                  if (!v) setAllowHalf(false);
                }}
              />
            </label>
            {isPizza && (
              <label className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
                <span className="text-sm">
                  Pode ser meio a meio
                  <span className="block text-xs text-muted-foreground">Combina com outra pizza que também o permita.</span>
                </span>
                <Switch checked={allowHalf} onCheckedChange={setAllowHalf} />
              </label>
            )}
          </section>

          <section className="space-y-3">
            <h3 className="text-sm font-semibold">Extras</h3>
            {groups.length === 0 ? (
              <p className="text-sm text-muted-foreground">Ainda não há grupos de extras. Crie-os na aba "Extras" (ex.: Bordas, Ingredientes extra).</p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {groups.map((g) => (
                  <label key={g.id} className="flex items-center gap-3 rounded-lg border border-border p-3 text-sm">
                    <Checkbox
                      checked={groupIds.includes(g.id)}
                      onCheckedChange={(v) => setGroupIds((cur) => (v ? [...cur, g.id] : cur.filter((x) => x !== g.id)))}
                    />
                    <span>
                      {g.name}
                      {!g.active && <span className="text-muted-foreground"> (inativo)</span>}
                    </span>
                  </label>
                ))}
              </div>
            )}
          </section>

          <label className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
            <span className="text-sm">
              Ativo
              <span className="block text-xs text-muted-foreground">Inativo não aparece no PDV nem no cardápio.</span>
            </span>
            <Switch checked={active} onCheckedChange={setActive} />
          </label>
        </div>

        <div className="border-t border-border bg-background px-5 py-3">
          {problem && (
            <p role="alert" className="mb-2 text-sm text-destructive">
              {problem}
            </p>
          )}
          <div className="flex items-center gap-2">
            {onDelete && (
              <Button variant="ghost" className="mr-auto text-destructive hover:text-destructive" onClick={onDelete} disabled={saving}>
                <Trash2 className="mr-1 h-4 w-4" /> Excluir
              </Button>
            )}
            <span className="flex-1" />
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
