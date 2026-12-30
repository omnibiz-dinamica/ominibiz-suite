import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, Pencil, Pizza, Plus, Search, Trash2, UtensilsCrossed } from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { ModuleGuard } from "@/components/ModuleGuard";
import { StateBox } from "@/components/retail/RetailShell";
import { MenuItemDialog } from "@/components/restaurant/MenuItemDialog";
import { ModifierGroupDialog } from "@/components/restaurant/ModifierGroupDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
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
import { normalizeSearch } from "@/lib/messages/format";
import {
  filterMenuItems,
  halfPizzaPrice,
  itemFromPrice,
  menuErrorMessage,
  type HalfPriceRule,
  type MenuCategory,
  type MenuItem,
  type ModifierGroup,
} from "@/lib/restaurant/menu";
import {
  MENU_QK,
  deleteMenuItem,
  mdb,
  menuPhotoUrl,
  saveHalfPriceRule,
  saveMenuItem,
  saveModifierGroup,
  useItemGroupLinks,
  useMenuCategories,
  useMenuItems,
  useMenuSizes,
  useModifierGroups,
  useModifierOptions,
  useRestaurantSettings,
} from "@/lib/restaurant/menu-api";

const MANAGER_ROLES = new Set(["manager", "owner", "super_admin"]);

export const Route = createFileRoute("/app/restaurante/menu")({
  head: () => ({
    meta: [
      { title: "Menu · Restaurante · OmniBiz" },
      { name: "description", content: "Cardápio do restaurante: produtos com foto, tamanhos, pizzas e extras." },
    ],
  }),
  component: () => (
    <RoleGuard allow={["manager", "owner", "super_admin", "employee"]}>
      <ModuleGuard module="restaurant_menu">
        <MenuPage />
      </ModuleGuard>
    </RoleGuard>
  ),
});

function MenuPage() {
  const { effectiveRole } = useAuth();
  const isManager = !!effectiveRole && MANAGER_ROLES.has(effectiveRole);
  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Menu</h1>
        <p className="text-sm text-muted-foreground">
          Produtos com foto, tamanhos, pizzas meio a meio e extras. É a base do PDV e do cardápio.
        </p>
      </header>
      {isManager ? (
        <Tabs defaultValue="produtos">
          <TabsList className="w-full justify-start overflow-x-auto sm:w-auto">
            <TabsTrigger value="produtos">Produtos</TabsTrigger>
            <TabsTrigger value="categorias">Categorias</TabsTrigger>
            <TabsTrigger value="extras">Extras</TabsTrigger>
            <TabsTrigger value="definicoes">Definições</TabsTrigger>
          </TabsList>
          <TabsContent value="produtos" className="mt-4">
            <ProductsTab canEdit />
          </TabsContent>
          <TabsContent value="categorias" className="mt-4">
            <CategoriesTab />
          </TabsContent>
          <TabsContent value="extras" className="mt-4">
            <ExtrasTab />
          </TabsContent>
          <TabsContent value="definicoes" className="mt-4">
            <SettingsTab />
          </TabsContent>
        </Tabs>
      ) : (
        <ProductsTab canEdit={false} />
      )}
    </div>
  );
}

function useInvalidateMenu() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: [MENU_QK] });
}

/* ------------------------------------------------------------------ Produtos */

function ProductsTab({ canEdit }: { canEdit: boolean }) {
  const { currentCompanyId } = useAuth();
  const { locale, currency } = useRetailCompany();
  const invalidate = useInvalidateMenu();
  const items = useMenuItems();
  const cats = useMenuCategories();
  const sizes = useMenuSizes();
  const groups = useModifierGroups();
  const links = useItemGroupLinks();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [status, setStatus] = useState<"active" | "inactive" | "all">("active");
  const [editing, setEditing] = useState<MenuItem | null | "new">(null);
  const [toDelete, setToDelete] = useState<MenuItem | null>(null);

  const list = useMemo(
    () => filterMenuItems(items.data ?? [], { category, status: canEdit ? status : "active", search }, normalizeSearch),
    [items.data, category, status, search, canEdit],
  );
  const catOf = (id: string | null) => (cats.data ?? []).find((c) => c.id === id);
  const current = editing === "new" ? null : editing;
  const linkedIds = current ? (links.data ?? []).filter((l) => l.item_id === current.id).map((l) => l.group_id) : [];

  const save = useMutation({
    mutationFn: (v: Parameters<typeof saveMenuItem>[0]) => saveMenuItem(v),
    onSuccess: () => {
      toast.success("Produto gravado");
      setEditing(null);
      invalidate();
    },
    onError: (e) => {
      toast.error(menuErrorMessage(e));
      invalidate();
    },
  });

  const remove = useMutation({
    mutationFn: (item: MenuItem) => deleteMenuItem(currentCompanyId!, item),
    onSuccess: () => {
      toast.success("Produto excluído");
      setToDelete(null);
      setEditing(null);
      invalidate();
    },
    onError: (e) => toast.error(menuErrorMessage(e)),
  });

  const loading = items.isLoading || cats.isLoading || sizes.isLoading;
  const error = items.error || cats.error || sizes.error;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-9" placeholder="Procurar produto" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger className="w-[180px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as categorias</SelectItem>
            <SelectItem value="none">Sem categoria</SelectItem>
            {(cats.data ?? []).map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {canEdit && (
          <>
            <Select value={status} onValueChange={(v) => setStatus(v as typeof status)}>
              <SelectTrigger className="w-[130px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="active">Ativos</SelectItem>
                <SelectItem value="inactive">Inativos</SelectItem>
                <SelectItem value="all">Todos</SelectItem>
              </SelectContent>
            </Select>
            <Button onClick={() => setEditing("new")}>
              <Plus className="mr-1 h-4 w-4" /> Novo produto
            </Button>
          </>
        )}
      </div>

      {loading ? (
        <StateBox kind="loading" />
      ) : error ? (
        <StateBox kind="error" text={menuErrorMessage(error)} />
      ) : list.length === 0 ? (
        <StateBox
          kind="empty"
          text={(items.data ?? []).length === 0 ? "Ainda não há produtos no menu." : "Nenhum produto com estes filtros."}
        />
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {list.map((item) => {
            const photo = menuPhotoUrl(item.photo_path);
            const cat = catOf(item.category_id);
            const p = itemFromPrice(item, sizes.data ?? []);
            const body = (
              <>
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-surface-muted">
                  {photo ? (
                    <img src={photo} alt="" loading="lazy" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                      {item.is_pizza ? <Pizza className="h-9 w-9 opacity-50" /> : <UtensilsCrossed className="h-9 w-9 opacity-50" />}
                    </div>
                  )}
                  {cat?.color && <span className="absolute inset-x-0 top-0 h-1.5" style={{ background: cat.color }} />}
                  {!item.active && (
                    <Badge variant="secondary" className="absolute right-2 top-2">
                      Inativo
                    </Badge>
                  )}
                </div>
                <div className="flex flex-1 flex-col gap-1 p-3 text-left">
                  <span className="line-clamp-2 font-medium leading-tight">{item.name}</span>
                  <span className="text-xs text-muted-foreground">{cat?.name ?? "Sem categoria"}</span>
                  <div className="mt-auto flex items-center justify-between gap-2 pt-1">
                    <span className="font-semibold tabular-nums">
                      {p.from && <span className="text-xs font-normal text-muted-foreground">desde </span>}
                      {formatMoney(p.price, locale, currency)}
                    </span>
                    {item.allow_half && (
                      <Badge variant="outline" className="text-[10px]">
                        ½ a ½
                      </Badge>
                    )}
                  </div>
                </div>
              </>
            );
            return (
              <li key={item.id} className="overflow-hidden rounded-xl border border-border bg-card">
                {canEdit ? (
                  <button
                    type="button"
                    onClick={() => setEditing(item)}
                    className="flex h-full w-full flex-col transition hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    aria-label={`Editar ${item.name}`}
                  >
                    {body}
                  </button>
                ) : (
                  <div className="flex h-full flex-col">{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {canEdit && (
        <>
          <MenuItemDialog
            open={editing !== null}
            item={current}
            categories={cats.data ?? []}
            sizes={sizes.data ?? []}
            groups={groups.data ?? []}
            linkedGroupIds={linkedIds}
            saving={save.isPending}
            onClose={() => setEditing(null)}
            onDelete={current ? () => setToDelete(current) : undefined}
            onSave={(v) =>
              save.mutate({
                ...v,
                companyId: currentCompanyId!,
                existing: current,
                existingSizes: current ? (sizes.data ?? []).filter((s) => s.item_id === current.id) : [],
                existingGroupIds: linkedIds,
              })
            }
          />
          <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Excluir "{toDelete?.name}"?</AlertDialogTitle>
                <AlertDialogDescription>
                  O produto, os tamanhos e a foto são apagados. Se só quer tirá-lo do PDV, desative-o em vez de excluir.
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
                  {remove.isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />} Excluir
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- Categorias */

function CategoriesTab() {
  const { currentCompanyId } = useAuth();
  const invalidate = useInvalidateMenu();
  const cats = useMenuCategories();
  const items = useMenuItems();
  const [edit, setEdit] = useState<Partial<MenuCategory> | null>(null);
  const [toDelete, setToDelete] = useState<MenuCategory | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const countOf = (id: string) => (items.data ?? []).filter((i) => i.category_id === id).length;

  const save = useMutation({
    mutationFn: async (c: Partial<MenuCategory>) => {
      const row = {
        name: (c.name ?? "").trim(),
        color: c.color || null,
        sort_order: Number(c.sort_order ?? 0) || 0,
        active: c.active ?? true,
      };
      const { error } = c.id
        ? await mdb("restaurant_menu_categories").update(row).eq("id", c.id).eq("company_id", currentCompanyId!)
        : await mdb("restaurant_menu_categories").insert({ ...row, company_id: currentCompanyId });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Categoria gravada");
      setEdit(null);
      invalidate();
    },
    onError: (e) => setProblem(menuErrorMessage(e)),
  });

  const remove = useMutation({
    mutationFn: async (c: MenuCategory) => {
      const { error } = await mdb("restaurant_menu_categories").delete().eq("id", c.id).eq("company_id", currentCompanyId!);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Categoria excluída");
      setToDelete(null);
      invalidate();
    },
    onError: (e) => toast.error(menuErrorMessage(e)),
  });

  const submit = () => {
    const name = (edit?.name ?? "").trim();
    if (!name) return setProblem("Indique o nome da categoria.");
    if (name.length > 80) return setProblem("O nome pode ter no máximo 80 caracteres.");
    setProblem(null);
    save.mutate(edit!);
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button
          onClick={() => {
            setProblem(null);
            setEdit({ active: true, sort_order: (cats.data?.length ?? 0) + 1, color: "#84B93C" });
          }}
        >
          <Plus className="mr-1 h-4 w-4" /> Nova categoria
        </Button>
      </div>
      {cats.isLoading ? (
        <StateBox kind="loading" />
      ) : cats.error ? (
        <StateBox kind="error" text={menuErrorMessage(cats.error)} />
      ) : (cats.data ?? []).length === 0 ? (
        <StateBox kind="empty" text="Crie categorias como Pizzas, Bebidas, Sobremesas." />
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border bg-card">
          {(cats.data ?? []).map((c) => (
            <li key={c.id} className="flex items-center gap-3 px-4 py-3">
              <span className="h-4 w-4 shrink-0 rounded-full border border-border" style={{ background: c.color ?? "transparent" }} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{c.name}</p>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {countOf(c.id)} produto(s) · ordem {c.sort_order}
                </p>
              </div>
              {!c.active && <Badge variant="secondary">Inativa</Badge>}
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Editar ${c.name}`}
                onClick={() => {
                  setProblem(null);
                  setEdit(c);
                }}
              >
                <Pencil className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" aria-label={`Excluir ${c.name}`} onClick={() => setToDelete(c)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={!!edit} onOpenChange={(o) => !o && !save.isPending && setEdit(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{edit?.id ? "Editar categoria" : "Nova categoria"}</DialogTitle>
            <DialogDescription>A cor identifica os botões desta categoria no PDV.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="mc-name">Nome</Label>
              <Input id="mc-name" maxLength={80} value={edit?.name ?? ""} onChange={(e) => setEdit((x) => ({ ...x, name: e.target.value }))} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="mc-color">Cor</Label>
                <Input
                  id="mc-color"
                  type="color"
                  className="h-10 p-1"
                  value={edit?.color ?? "#84B93C"}
                  onChange={(e) => setEdit((x) => ({ ...x, color: e.target.value.toUpperCase() }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="mc-order">Ordem</Label>
                <Input
                  id="mc-order"
                  type="number"
                  className="tabular-nums"
                  value={edit?.sort_order ?? 0}
                  onChange={(e) => setEdit((x) => ({ ...x, sort_order: Number(e.target.value) }))}
                />
              </div>
            </div>
            <label className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
              <span className="text-sm">Ativa</span>
              <Switch checked={edit?.active ?? true} onCheckedChange={(v) => setEdit((x) => ({ ...x, active: v }))} />
            </label>
            {problem && (
              <p role="alert" className="text-sm text-destructive">
                {problem}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEdit(null)} disabled={save.isPending}>
              Cancelar
            </Button>
            <Button onClick={submit} disabled={save.isPending}>
              {save.isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />} Gravar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir a categoria "{toDelete?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>
              {toDelete && countOf(toDelete.id) > 0
                ? `Os ${countOf(toDelete.id)} produto(s) desta categoria não são apagados: ficam "Sem categoria".`
                : "Esta categoria não tem produtos."}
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

/* -------------------------------------------------------------------- Extras */

function ExtrasTab() {
  const { currentCompanyId } = useAuth();
  const { locale, currency } = useRetailCompany();
  const invalidate = useInvalidateMenu();
  const groups = useModifierGroups();
  const options = useModifierOptions();
  const links = useItemGroupLinks();
  const [editing, setEditing] = useState<ModifierGroup | null | "new">(null);
  const [toDelete, setToDelete] = useState<ModifierGroup | null>(null);
  const current = editing === "new" ? null : editing;

  const save = useMutation({
    mutationFn: (v: { g: Parameters<typeof saveModifierGroup>[3]; opts: Parameters<typeof saveModifierGroup>[4] }) =>
      saveModifierGroup(
        currentCompanyId!,
        current,
        current ? (options.data ?? []).filter((o) => o.group_id === current.id) : [],
        v.g,
        v.opts,
      ),
    onSuccess: () => {
      toast.success("Grupo de extras gravado");
      setEditing(null);
      invalidate();
    },
    onError: (e) => {
      toast.error(menuErrorMessage(e));
      invalidate();
    },
  });

  const remove = useMutation({
    mutationFn: async (g: ModifierGroup) => {
      const { error } = await mdb("restaurant_modifier_groups").delete().eq("id", g.id).eq("company_id", currentCompanyId!);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Grupo excluído");
      setToDelete(null);
      invalidate();
    },
    onError: (e) => toast.error(menuErrorMessage(e)),
  });

  const usedBy = (id: string) => (links.data ?? []).filter((l) => l.group_id === id).length;
  const rule = (g: ModifierGroup) =>
    g.min_select === 0 ? `Opcional · até ${g.max_select}` : g.min_select === g.max_select ? `Escolher ${g.min_select}` : `Escolher ${g.min_select} a ${g.max_select}`;

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => setEditing("new")}>
          <Plus className="mr-1 h-4 w-4" /> Novo grupo
        </Button>
      </div>
      {groups.isLoading || options.isLoading ? (
        <StateBox kind="loading" />
      ) : groups.error ? (
        <StateBox kind="error" text={menuErrorMessage(groups.error)} />
      ) : (groups.data ?? []).length === 0 ? (
        <StateBox kind="empty" text="Crie grupos como Bordas, Ingredientes extra ou Molhos e ligue-os aos produtos." />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {(groups.data ?? []).map((g) => {
            const opts = (options.data ?? []).filter((o) => o.group_id === g.id).sort((a, b) => a.sort_order - b.sort_order);
            return (
              <article key={g.id} className="rounded-xl border border-border bg-card p-4">
                <header className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <h3 className="font-medium">{g.name}</h3>
                    <p className="text-xs text-muted-foreground">
                      {rule(g)} · usado em {usedBy(g.id)} produto(s)
                    </p>
                  </div>
                  {!g.active && <Badge variant="secondary">Inativo</Badge>}
                  <Button variant="ghost" size="icon" aria-label={`Editar ${g.name}`} onClick={() => setEditing(g)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" aria-label={`Excluir ${g.name}`} onClick={() => setToDelete(g)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </header>
                <ul className="mt-3 flex flex-wrap gap-1.5">
                  {opts.map((o) => (
                    <li key={o.id} className={`rounded-full border border-border px-2.5 py-1 text-xs ${o.active ? "" : "opacity-50 line-through"}`}>
                      {o.name}
                      {Number(o.price_delta) > 0 && (
                        <span className="ml-1 tabular-nums text-muted-foreground">+{formatMoney(o.price_delta, locale, currency)}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>
      )}

      <ModifierGroupDialog
        open={editing !== null}
        group={current}
        options={options.data ?? []}
        saving={save.isPending}
        onClose={() => setEditing(null)}
        onSave={(g, opts) => save.mutate({ g, opts })}
      />

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir o grupo "{toDelete?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>
              As opções do grupo são apagadas e ele sai dos {toDelete ? usedBy(toDelete.id) : 0} produto(s) onde está ligado. Os produtos não são
              apagados.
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

/* ---------------------------------------------------------------- Definições */

function SettingsTab() {
  const { currentCompanyId } = useAuth();
  const { locale, currency } = useRetailCompany();
  const invalidate = useInvalidateMenu();
  const settings = useRestaurantSettings();
  const [rule, setRule] = useState<HalfPriceRule | null>(null);
  const value = rule ?? settings.data?.half_price_rule ?? "maior";

  const save = useMutation({
    mutationFn: () => saveHalfPriceRule(currentCompanyId!, value),
    onSuccess: () => {
      toast.success("Definições gravadas");
      setRule(null);
      invalidate();
    },
    onError: (e) => toast.error(menuErrorMessage(e)),
  });

  if (settings.isLoading) return <StateBox kind="loading" />;
  if (settings.error) return <StateBox kind="error" text={menuErrorMessage(settings.error)} />;

  const ex = (r: HalfPriceRule) => formatMoney(halfPizzaPrice(12, 9, r), locale, currency);
  return (
    <section className="max-w-xl space-y-4 rounded-xl border border-border bg-card p-5">
      <div>
        <h2 className="font-semibold">Preço da pizza meio a meio</h2>
        <p className="text-sm text-muted-foreground">
          Exemplo com metades de {formatMoney(12, locale, currency)} e {formatMoney(9, locale, currency)}.
        </p>
      </div>
      <RadioGroup value={value} onValueChange={(v) => setRule(v as HalfPriceRule)} className="space-y-2">
        <label className="flex items-center gap-3 rounded-lg border border-border p-3 text-sm">
          <RadioGroupItem value="maior" />
          <span className="flex-1">Cobra a metade mais cara</span>
          <span className="tabular-nums text-muted-foreground">{ex("maior")}</span>
        </label>
        <label className="flex items-center gap-3 rounded-lg border border-border p-3 text-sm">
          <RadioGroupItem value="media" />
          <span className="flex-1">Cobra a média das duas metades</span>
          <span className="tabular-nums text-muted-foreground">{ex("media")}</span>
        </label>
      </RadioGroup>
      <div className="flex justify-end">
        <Button onClick={() => save.mutate()} disabled={save.isPending || rule === null}>
          {save.isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />} Gravar
        </Button>
      </div>
    </section>
  );
}
