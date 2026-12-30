/**
 * Restaurante · Menu — leitura e escrita (30/12/2026).
 * Tudo passa pelo RLS do banco (empresa + módulo restaurant_menu; escrita só gestores).
 */
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import {
  MENU_PHOTO_BUCKET,
  menuPhotoPath,
  parseMoney,
  type HalfPriceRule,
  type ItemGroupLink,
  type MenuCategory,
  type MenuItem,
  type MenuItemForm,
  type MenuSize,
  type ModifierGroup,
  type ModifierOption,
} from "./menu";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const mdb = (table: string) => (supabase.from as any)(table);

export const MENU_QK = "restaurant-menu";

function useMenuTable<T>(table: string, order: string[] = ["sort_order", "name"]) {
  const { currentCompanyId } = useAuth();
  return useQuery({
    queryKey: [MENU_QK, table, currentCompanyId],
    enabled: !!currentCompanyId,
    queryFn: async () => {
      let q = mdb(table).select("*").eq("company_id", currentCompanyId!);
      for (const col of order) q = q.order(col, { ascending: true });
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as T[];
    },
  });
}

export const useMenuCategories = () => useMenuTable<MenuCategory>("restaurant_menu_categories");
export const useMenuItems = () => useMenuTable<MenuItem>("restaurant_menu_items");
export const useMenuSizes = () => useMenuTable<MenuSize>("restaurant_item_sizes");
export const useModifierGroups = () => useMenuTable<ModifierGroup>("restaurant_modifier_groups");
export const useModifierOptions = () => useMenuTable<ModifierOption>("restaurant_modifier_options");
export const useItemGroupLinks = () => useMenuTable<ItemGroupLink>("restaurant_item_modifier_groups", ["sort_order"]);

export function useRestaurantSettings() {
  const { currentCompanyId } = useAuth();
  return useQuery({
    queryKey: [MENU_QK, "restaurant_settings", currentCompanyId],
    enabled: !!currentCompanyId,
    queryFn: async () => {
      const { data, error } = await mdb("restaurant_settings").select("*").eq("company_id", currentCompanyId!).maybeSingle();
      if (error) throw error;
      return { half_price_rule: ((data?.half_price_rule as HalfPriceRule) ?? "maior") as HalfPriceRule };
    },
  });
}

export async function saveHalfPriceRule(companyId: string, rule: HalfPriceRule) {
  const { error } = await mdb("restaurant_settings").upsert({ company_id: companyId, half_price_rule: rule }, { onConflict: "company_id" });
  if (error) throw error;
}

export function menuPhotoUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  return supabase.storage.from(MENU_PHOTO_BUCKET).getPublicUrl(path).data.publicUrl;
}

export async function uploadMenuPhoto(companyId: string, file: File): Promise<string> {
  const path = menuPhotoPath(companyId, file.name);
  const { error } = await supabase.storage.from(MENU_PHOTO_BUCKET).upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw error;
  return path;
}

/** Remove fotos antigas sem bloquear a gravação (melhor esforço). */
export async function removeMenuPhoto(path: string | null | undefined) {
  if (!path) return;
  await supabase.storage.from(MENU_PHOTO_BUCKET).remove([path]).catch(() => undefined);
}

export type SaveItemInput = {
  companyId: string;
  existing: MenuItem | null;
  existingSizes: MenuSize[];
  existingGroupIds: string[];
  form: Omit<MenuItemForm, "sizes"> & { category_id: string | null; active: boolean; sizes: { id?: string; name: string; price: string }[] };
  groupIds: string[];
  photo: { file: File | null; remove: boolean };
};

/**
 * Grava produto + tamanhos + grupos de extras. A foto nova só substitui a antiga
 * depois de o produto gravar; se falhar, a foto nova enviada é apagada.
 */
export async function saveMenuItem(input: SaveItemInput): Promise<string> {
  const { companyId, existing, form } = input;
  let newPhoto: string | null = null;
  if (input.photo.file) newPhoto = await uploadMenuPhoto(companyId, input.photo.file);
  const photo_path = newPhoto ?? (input.photo.remove ? null : (existing?.photo_path ?? null));
  const sizes = form.sizes.filter((s) => s.name.trim() || s.price.trim());
  const row = {
    company_id: companyId,
    category_id: form.category_id,
    name: form.name.trim(),
    description: form.description.trim() || null,
    price: sizes.length ? (parseMoney(sizes[0].price) ?? 0) : (parseMoney(form.price) ?? 0),
    is_pizza: form.is_pizza,
    allow_half: form.is_pizza && form.allow_half,
    active: form.active,
    photo_path,
  };
  let itemId = existing?.id ?? "";
  try {
    if (existing) {
      const { error } = await mdb("restaurant_menu_items").update(row).eq("id", existing.id).eq("company_id", companyId);
      if (error) throw error;
    } else {
      const { data, error } = await mdb("restaurant_menu_items").insert(row).select("id").single();
      if (error) throw error;
      itemId = data.id as string;
    }
  } catch (err) {
    if (newPhoto) await removeMenuPhoto(newPhoto);
    throw err;
  }
  if (existing?.photo_path && existing.photo_path !== photo_path) await removeMenuPhoto(existing.photo_path);

  // Tamanhos: apaga os retirados, atualiza os mantidos, cria os novos.
  const keepIds = new Set(sizes.filter((s) => s.id).map((s) => s.id!));
  const drop = input.existingSizes.filter((s) => !keepIds.has(s.id)).map((s) => s.id);
  if (drop.length) {
    const { error } = await mdb("restaurant_item_sizes").delete().in("id", drop).eq("company_id", companyId);
    if (error) throw error;
  }
  for (const [i, s] of sizes.entries()) {
    const data = { name: s.name.trim(), price: parseMoney(s.price) ?? 0, sort_order: i };
    const { error } = s.id
      ? await mdb("restaurant_item_sizes").update(data).eq("id", s.id).eq("company_id", companyId)
      : await mdb("restaurant_item_sizes").insert({ ...data, company_id: companyId, item_id: itemId });
    if (error) throw error;
  }

  // Grupos de extras ligados ao produto.
  const want = new Set(input.groupIds);
  const had = new Set(input.existingGroupIds);
  const removeIds = [...had].filter((g) => !want.has(g));
  if (removeIds.length) {
    const { error } = await mdb("restaurant_item_modifier_groups").delete().eq("item_id", itemId).in("group_id", removeIds);
    if (error) throw error;
  }
  const addRows = input.groupIds
    .filter((g) => !had.has(g))
    .map((g) => ({ item_id: itemId, group_id: g, company_id: companyId, sort_order: input.groupIds.indexOf(g) }));
  if (addRows.length) {
    const { error } = await mdb("restaurant_item_modifier_groups").insert(addRows);
    if (error) throw error;
  }
  return itemId;
}

export async function deleteMenuItem(companyId: string, item: MenuItem) {
  const { error } = await mdb("restaurant_menu_items").delete().eq("id", item.id).eq("company_id", companyId);
  if (error) throw error;
  await removeMenuPhoto(item.photo_path);
}

export async function saveModifierGroup(
  companyId: string,
  existing: ModifierGroup | null,
  existingOptions: ModifierOption[],
  g: { name: string; min_select: number; max_select: number; active: boolean },
  options: { id?: string; name: string; price: string; active: boolean }[],
) {
  const row = { company_id: companyId, name: g.name.trim(), min_select: g.min_select, max_select: g.max_select, active: g.active };
  let groupId = existing?.id ?? "";
  if (existing) {
    const { error } = await mdb("restaurant_modifier_groups").update(row).eq("id", existing.id).eq("company_id", companyId);
    if (error) throw error;
  } else {
    const { data, error } = await mdb("restaurant_modifier_groups").insert(row).select("id").single();
    if (error) throw error;
    groupId = data.id as string;
  }
  const list = options.filter((o) => o.name.trim());
  const keep = new Set(list.filter((o) => o.id).map((o) => o.id!));
  const drop = existingOptions.filter((o) => !keep.has(o.id)).map((o) => o.id);
  if (drop.length) {
    const { error } = await mdb("restaurant_modifier_options").delete().in("id", drop).eq("company_id", companyId);
    if (error) throw error;
  }
  for (const [i, o] of list.entries()) {
    const data = { name: o.name.trim(), price_delta: parseMoney(o.price) ?? 0, sort_order: i, active: o.active };
    const { error } = o.id
      ? await mdb("restaurant_modifier_options").update(data).eq("id", o.id).eq("company_id", companyId)
      : await mdb("restaurant_modifier_options").insert({ ...data, company_id: companyId, group_id: groupId });
    if (error) throw error;
  }
}
