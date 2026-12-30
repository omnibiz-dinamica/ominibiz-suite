/**
 * Restaurante & Delivery · Etapa 1 (30/12/2026) — Menu.
 * Regras puras (sem React/Supabase) do cardápio: preços, pizza meio a meio,
 * validações e caminho das fotos. Testadas em tests/restaurant-menu.test.ts.
 * O banco repete as regras críticas (RLS por empresa + módulo, triggers).
 */

export const MENU_PHOTO_BUCKET = "restaurant-menu";
export const MENU_PHOTO_MAX_BYTES = 5 * 1024 * 1024;
export const MENU_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export type HalfPriceRule = "maior" | "media";

export type MenuCategory = {
  id: string;
  company_id: string;
  name: string;
  color: string | null;
  sort_order: number;
  active: boolean;
};

export type MenuItem = {
  id: string;
  company_id: string;
  category_id: string | null;
  name: string;
  description: string | null;
  photo_path: string | null;
  price: number;
  is_pizza: boolean;
  allow_half: boolean;
  sort_order: number;
  active: boolean;
};

export type MenuSize = {
  id: string;
  company_id: string;
  item_id: string;
  name: string;
  price: number;
  sort_order: number;
  active: boolean;
};

export type ModifierGroup = {
  id: string;
  company_id: string;
  name: string;
  min_select: number;
  max_select: number;
  sort_order: number;
  active: boolean;
};

export type ModifierOption = {
  id: string;
  company_id: string;
  group_id: string;
  name: string;
  price_delta: number;
  sort_order: number;
  active: boolean;
};

export type ItemGroupLink = { item_id: string; group_id: string; company_id: string; sort_order: number };

/** Converte "9,50" / "9.50" / " 9 " em número com 2 casas; null se inválido ou negativo. */
export function parseMoney(raw: string | number | null | undefined): number | null {
  if (raw == null) return null;
  const s = String(raw).trim().replace(/\s/g, "").replace(",", ".");
  if (!s || !/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
}

/** Tamanhos ativos de um produto, pela ordem definida. */
export function activeSizes(sizes: MenuSize[], itemId: string): MenuSize[] {
  return sizes
    .filter((s) => s.item_id === itemId && s.active)
    .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name));
}

/** Preço "a partir de" mostrado no botão do produto: o menor tamanho ativo, ou o preço base. */
export function itemFromPrice(item: Pick<MenuItem, "id" | "price">, sizes: MenuSize[]): { price: number; from: boolean } {
  const list = activeSizes(sizes, item.id);
  if (list.length === 0) return { price: Number(item.price), from: false };
  const min = Math.min(...list.map((s) => Number(s.price)));
  return { price: min, from: list.length > 1 };
}

/** Preço da pizza meio a meio: metade mais cara ("maior") ou média das duas ("media"). */
export function halfPizzaPrice(a: number, b: number, rule: HalfPriceRule): number {
  const v = rule === "media" ? (Number(a) + Number(b)) / 2 : Math.max(Number(a), Number(b));
  return Math.round(v * 100) / 100;
}

export type MenuItemForm = {
  name: string;
  description: string;
  price: string;
  is_pizza: boolean;
  allow_half: boolean;
  sizes: { name: string; price: string }[];
};

/** Primeiro problema do formulário de produto (mesmas regras do banco), ou null. */
export function menuItemProblem(f: MenuItemForm): string | null {
  const name = f.name.trim();
  if (!name) return "Indique o nome do produto.";
  if (name.length > 120) return "O nome pode ter no máximo 120 caracteres.";
  if (f.description.length > 500) return "A descrição pode ter no máximo 500 caracteres.";
  const sizes = f.sizes.filter((s) => s.name.trim() || s.price.trim());
  if (sizes.length === 0 && parseMoney(f.price) === null) return "Indique um preço válido (ex.: 9,50).";
  const seen = new Set<string>();
  for (const s of sizes) {
    const n = s.name.trim();
    if (!n) return "Cada tamanho precisa de um nome.";
    if (n.length > 40) return "O nome do tamanho pode ter no máximo 40 caracteres.";
    if (parseMoney(s.price) === null) return `Preço inválido no tamanho "${n}".`;
    const k = n.toLowerCase();
    if (seen.has(k)) return `O tamanho "${n}" está repetido.`;
    seen.add(k);
  }
  if (f.allow_half && !f.is_pizza) return "Só pizzas podem ser meio a meio.";
  return null;
}

/** Problema de um grupo de extras (mín./máx.), ou null. */
export function modifierGroupProblem(g: { name: string; min_select: number; max_select: number }): string | null {
  if (!g.name.trim()) return "Indique o nome do grupo.";
  if (g.name.trim().length > 60) return "O nome do grupo pode ter no máximo 60 caracteres.";
  if (!Number.isInteger(g.min_select) || g.min_select < 0) return "O mínimo tem de ser 0 ou mais.";
  if (!Number.isInteger(g.max_select) || g.max_select < 1) return "O máximo tem de ser 1 ou mais.";
  if (g.min_select > g.max_select) return "O mínimo não pode ser maior que o máximo.";
  return null;
}

/** Caminho da foto: sempre dentro da pasta da empresa (o banco recusa outro). */
export function menuPhotoPath(companyId: string, fileName: string, now: number = Date.now()): string {
  const ext = (fileName.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
  const rand = Math.random().toString(36).slice(2, 8);
  return `${companyId}/items/${now}-${rand}.${ext}`;
}

/** Problema do ficheiro de foto, ou null. */
export function menuPhotoProblem(file: { type: string; size: number }): string | null {
  if (!(MENU_PHOTO_TYPES as readonly string[]).includes(file.type)) return "Use uma foto JPG, PNG ou WEBP.";
  if (file.size > MENU_PHOTO_MAX_BYTES) return "A foto pode ter no máximo 5 MB.";
  return null;
}

/** Mensagens claras para erros do banco do menu. */
export function menuErrorMessage(err: unknown): string {
  const e = err as { code?: string; message?: string } | null;
  if (!e) return "Erro desconhecido";
  if (e.code === "23505") return "Já existe um registo com este nome.";
  if (e.code === "42P01" || (/restaurant_/.test(e.message ?? "") && /does not exist/.test(e.message ?? "")))
    return "O Menu ainda não foi ativado no banco de dados (falta aplicar o SQL da Etapa 1).";
  if (e.code === "42501") return e.message || "Sem permissão.";
  return e.message || "Erro ao gravar";
}

/** Filtra produtos por categoria ("all" | "none" | id), estado e texto. */
export function filterMenuItems(
  items: MenuItem[],
  opts: { category: string; status: "active" | "inactive" | "all"; search: string },
  normalize: (s: string) => string,
): MenuItem[] {
  const s = normalize(opts.search.trim());
  return items
    .filter(
      (i) =>
        (opts.category === "all" || (opts.category === "none" ? !i.category_id : i.category_id === opts.category)) &&
        (opts.status === "all" || (opts.status === "active" ? i.active : !i.active)) &&
        (!s || normalize(i.name).includes(s) || (i.description ? normalize(i.description).includes(s) : false)),
    )
    .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name));
}
