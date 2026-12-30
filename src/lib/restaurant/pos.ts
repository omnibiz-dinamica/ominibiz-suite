/**
 * Restaurante · Etapa 2 (30/12/2026) — PDV touch e pedidos.
 * Regras puras do carrinho. O preço aqui é só PRÉ-VISUALIZAÇÃO: o valor que conta
 * é recalculado no banco (restaurant_order_create) a partir do Menu.
 * Testadas em tests/restaurant-pos.test.ts.
 */
import {
  halfPizzaPrice,
  type HalfPriceRule,
  type ItemGroupLink,
  type MenuItem,
  type MenuSize,
  type ModifierGroup,
  type ModifierOption,
} from "./menu";

export type OrderChannel = "balcao" | "levar" | "entrega" | "mesa";
export type OrderStatus = "novo" | "em_preparo" | "pronto" | "saiu" | "entregue" | "cancelado";
export type PaymentMethod = "dinheiro" | "cartao" | "mbway" | "multibanco" | "pix" | "transferencia" | "outro";

export const CHANNEL_LABEL: Record<OrderChannel, string> = { balcao: "Balcão", levar: "Para levar", entrega: "Entrega", mesa: "Mesa" };
export const STATUS_LABEL: Record<OrderStatus, string> = {
  novo: "Novo",
  em_preparo: "Em preparo",
  pronto: "Pronto",
  saiu: "Saiu para entrega",
  entregue: "Entregue",
  cancelado: "Cancelado",
};
export const PAYMENT_LABEL: Record<PaymentMethod, string> = {
  dinheiro: "Dinheiro",
  cartao: "Cartão",
  mbway: "MB Way",
  multibanco: "Multibanco",
  pix: "PIX",
  transferencia: "Transferência",
  outro: "Outro",
};

/** Formas de pagamento mostradas por país (PIX só no Brasil; MB Way/Multibanco fora do Brasil). */
export function paymentMethodsFor(country: string | null | undefined): PaymentMethod[] {
  return country === "BR" ? ["dinheiro", "cartao", "pix", "outro"] : ["dinheiro", "cartao", "mbway", "multibanco", "outro"];
}

/** Próximo estado permitido (o mesmo fluxo do banco). */
export function nextStatus(status: OrderStatus, channel: OrderChannel): OrderStatus | null {
  switch (status) {
    case "novo":
      return "em_preparo";
    case "em_preparo":
      return "pronto";
    case "pronto":
      return channel === "entrega" ? "saiu" : "entregue";
    case "saiu":
      return "entregue";
    default:
      return null;
  }
}

export type CartLine = {
  key: string;
  itemId: string;
  sizeId: string | null;
  halfItemId: string | null;
  optionIds: string[];
  quantity: number;
  notes: string;
};

export type MenuData = {
  items: MenuItem[];
  sizes: MenuSize[];
  groups: ModifierGroup[];
  options: ModifierOption[];
  links: ItemGroupLink[];
  rule: HalfPriceRule;
};

const norm = (s: string) => s.trim().toLowerCase();

export function itemSizes(sizes: MenuSize[], itemId: string): MenuSize[] {
  return sizes.filter((s) => s.item_id === itemId && s.active).sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name));
}

/** Grupos de extras ativos ligados ao produto, com as opções ativas. */
export function itemGroups(menu: Pick<MenuData, "groups" | "options" | "links">, itemId: string) {
  const ids = menu.links.filter((l) => l.item_id === itemId).sort((a, b) => a.sort_order - b.sort_order).map((l) => l.group_id);
  return ids
    .map((id) => menu.groups.find((g) => g.id === id && g.active))
    .filter((g): g is ModifierGroup => !!g)
    .map((g) => ({
      group: g,
      options: menu.options.filter((o) => o.group_id === g.id && o.active).sort((a, b) => a.sort_order - b.sort_order),
    }));
}

/** Pizzas que podem fazer a outra metade (mesmo tamanho pelo nome, ou ambas sem tamanhos). */
export function halfCandidates(menu: Pick<MenuData, "items" | "sizes">, itemId: string, sizeName: string | null): MenuItem[] {
  const self = menu.items.find((i) => i.id === itemId);
  if (!self?.allow_half) return [];
  return menu.items
    .filter((i) => i.id !== itemId && i.active && i.allow_half)
    .filter((i) => {
      const s = itemSizes(menu.sizes, i.id);
      return sizeName ? s.some((x) => norm(x.name) === norm(sizeName)) : s.length === 0;
    })
    .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name));
}

/** Problema da seleção de extras (mín./máx. por grupo), ou null. */
export function selectionProblem(menu: Pick<MenuData, "groups" | "options" | "links">, itemId: string, optionIds: string[]): string | null {
  for (const { group, options } of itemGroups(menu, itemId)) {
    const n = options.filter((o) => optionIds.includes(o.id)).length;
    if (n < group.min_select || n > group.max_select) {
      if (group.min_select === group.max_select) return `Escolha ${group.min_select} em "${group.name}".`;
      if (n < group.min_select) return `Escolha pelo menos ${group.min_select} em "${group.name}".`;
      return `No máximo ${group.max_select} em "${group.name}".`;
    }
  }
  return null;
}

/** Preço unitário da linha (pré-visualização). null se a linha não é válida para o menu atual. */
export function lineUnitPrice(menu: MenuData, line: Omit<CartLine, "key" | "quantity" | "notes">): number | null {
  const item = menu.items.find((i) => i.id === line.itemId && i.active);
  if (!item) return null;
  const sizes = itemSizes(menu.sizes, item.id);
  let base: number;
  let sizeName: string | null = null;
  if (sizes.length) {
    const s = sizes.find((x) => x.id === line.sizeId);
    if (!s) return null;
    base = Number(s.price);
    sizeName = s.name;
  } else {
    if (line.sizeId) return null;
    base = Number(item.price);
  }
  if (line.halfItemId) {
    const half = halfCandidates(menu, item.id, sizeName).find((h) => h.id === line.halfItemId);
    if (!half) return null;
    const hp = sizeName
      ? Number(itemSizes(menu.sizes, half.id).find((x) => norm(x.name) === norm(sizeName!))!.price)
      : Number(half.price);
    base = halfPizzaPrice(base, hp, menu.rule);
  }
  const groups = itemGroups(menu, item.id);
  const allowed = groups.flatMap((g) => g.options);
  let mods = 0;
  for (const id of line.optionIds) {
    const o = allowed.find((x) => x.id === id);
    if (!o) return null;
    mods += Number(o.price_delta);
  }
  return Math.round((base + mods) * 100) / 100;
}

/** Texto curto da linha: "Grande · ½ Calabresa · Catupiry". */
export function lineDescription(menu: MenuData, line: CartLine): string {
  const parts: string[] = [];
  const size = menu.sizes.find((s) => s.id === line.sizeId);
  if (size) parts.push(size.name);
  const half = menu.items.find((i) => i.id === line.halfItemId);
  if (half) parts.push(`½ ${half.name}`);
  for (const id of line.optionIds) {
    const o = menu.options.find((x) => x.id === id);
    if (o) parts.push(o.name);
  }
  if (line.notes.trim()) parts.push(`“${line.notes.trim()}”`);
  return parts.join(" · ");
}

export type CartTotals = { subtotal: number; discount: number; fee: number; total: number; invalid: number };

export function cartTotals(menu: MenuData, lines: CartLine[], discount = 0, fee = 0): CartTotals {
  let subtotal = 0;
  let invalid = 0;
  for (const l of lines) {
    const u = lineUnitPrice(menu, l);
    if (u == null) invalid += 1;
    else subtotal += Math.round(u * l.quantity * 100) / 100;
  }
  subtotal = Math.round(subtotal * 100) / 100;
  const d = Math.min(Math.max(0, discount), subtotal);
  const f = Math.max(0, fee);
  return { subtotal, discount: d, fee: f, total: Math.round((subtotal - d + f) * 100) / 100, invalid };
}

/** Junta linhas iguais (mesmo produto, tamanho, metade, extras e nota) somando quantidades. */
export function addLine(lines: CartLine[], line: CartLine): CartLine[] {
  const same = (a: CartLine) =>
    a.itemId === line.itemId &&
    a.sizeId === line.sizeId &&
    a.halfItemId === line.halfItemId &&
    a.notes.trim() === line.notes.trim() &&
    [...a.optionIds].sort().join() === [...line.optionIds].sort().join();
  const hit = lines.find(same);
  if (hit) return lines.map((l) => (l === hit ? { ...l, quantity: Math.min(99, l.quantity + line.quantity) } : l));
  return [...lines, line];
}

/** Linhas no formato do RPC (sem preços: o banco calcula). */
export function toRpcItems(lines: CartLine[]) {
  return lines.map((l) => ({
    item_id: l.itemId,
    size_id: l.sizeId,
    half_item_id: l.halfItemId,
    option_ids: l.optionIds,
    quantity: l.quantity,
    notes: l.notes.trim() || null,
  }));
}

/** Troco em dinheiro; null se o valor recebido não chega. */
export function changeFor(total: number, received: number): number | null {
  if (!Number.isFinite(received) || received < total) return null;
  return Math.round((received - total) * 100) / 100;
}

/** Notas rápidas de dinheiro: o total arredondado e as notas seguintes acima dele. */
export function quickCashAmounts(total: number): number[] {
  const out = new Set<number>([Math.ceil(total * 100) / 100]);
  for (const step of [5, 10, 20, 50, 100]) {
    const v = Math.ceil(total / step) * step;
    if (v >= total) out.add(v);
  }
  return [...out].sort((a, b) => a - b).slice(0, 4);
}

/** Problema dos dados do pedido antes de enviar, ou null (o banco valida de novo). */
export function checkoutProblem(o: { channel: OrderChannel; phone: string; address: string; lines: number }): string | null {
  if (o.lines === 0) return "Adicione pelo menos um produto.";
  if (o.channel === "entrega" && (!o.phone.trim() || !o.address.trim())) return "Para entrega indique o telefone e a morada.";
  return null;
}
