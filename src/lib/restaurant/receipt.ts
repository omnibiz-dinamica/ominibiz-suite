/**
 * Restaurante · Etapa 3 (30/12/2026) — Talão do cliente e comanda da cozinha.
 * Gera o HTML para impressora de talões (80 mm) ou A4. Função pura e testada
 * (tests/restaurant-kitchen.test.ts). O talão NÃO é fatura: leva sempre
 * "Documento sem valor fiscal" até existir a integração com faturação certificada.
 */
import { CHANNEL_LABEL, PAYMENT_LABEL, type OrderChannel, type PaymentMethod } from "./pos";

export type ReceiptOrder = {
  number: number;
  channel: OrderChannel;
  created_at: string;
  customer_name: string | null;
  customer_phone: string | null;
  delivery_address: string | null;
  notes: string | null;
  subtotal: number;
  discount: number;
  delivery_fee: number;
  total: number;
  payment_status: "pago" | "a_pagar";
  payment_method: PaymentMethod | null;
  paid_amount: number | null;
  change_amount: number | null;
  zone_name?: string | null;
  delivery_postal_code?: string | null;
  courier_name?: string | null;
  table_name?: string | null;
};

export type ReceiptItem = {
  name: string;
  size_name: string | null;
  half_name: string | null;
  modifiers: { name: string }[];
  notes: string | null;
  quantity: number;
  line_total: number;
};

export type ReceiptKind = "cliente" | "cozinha";

export const NON_FISCAL_NOTICE = "Documento sem valor fiscal";

const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function itemDetails(i: Pick<ReceiptItem, "size_name" | "half_name" | "modifiers">): string {
  return [i.size_name, i.half_name ? `½ ${i.half_name}` : null, ...(i.modifiers ?? []).map((m) => m.name)].filter(Boolean).join(" · ");
}

export function buildReceiptHtml(o: {
  kind: ReceiptKind;
  companyName: string;
  order: ReceiptOrder;
  items: ReceiptItem[];
  money: (n: number) => string;
  locale: string;
}): string {
  const { order, items, money, kind } = o;
  const when = new Date(order.created_at).toLocaleString(o.locale, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  const lines = items
    .map((i) => {
      const det = itemDetails(i);
      const price = kind === "cliente" ? `<span class="r">${esc(money(Number(i.line_total)))}</span>` : "";
      return `<div class="item"><div class="row"><span><b>${i.quantity}×</b> ${esc(i.name)}</span>${price}</div>${
        det ? `<div class="det">${esc(det)}</div>` : ""
      }${i.notes ? `<div class="note">» ${esc(i.notes)}</div>` : ""}</div>`;
    })
    .join("");

  const customer = [
    order.customer_name ? `<div>Cliente: ${esc(order.customer_name)}</div>` : "",
    order.customer_phone ? `<div>Tel.: ${esc(order.customer_phone)}</div>` : "",
    order.channel === "entrega" && order.delivery_address
      ? `<div>Morada: ${esc(order.delivery_address)}${order.delivery_postal_code ? ` · ${esc(order.delivery_postal_code)}` : ""}</div>`
      : "",
    order.channel === "entrega" && order.zone_name ? `<div>Zona: ${esc(order.zone_name)}</div>` : "",
    order.channel === "entrega" && order.courier_name ? `<div>Entregador: ${esc(order.courier_name)}</div>` : "",
  ].join("");

  const totals =
    kind === "cliente"
      ? `<div class="sep"></div>
<div class="row"><span>Subtotal</span><span class="r">${esc(money(Number(order.subtotal)))}</span></div>
${Number(order.discount) > 0 ? `<div class="row"><span>Desconto</span><span class="r">−${esc(money(Number(order.discount)))}</span></div>` : ""}
${Number(order.delivery_fee) > 0 ? `<div class="row"><span>Entrega</span><span class="r">${esc(money(Number(order.delivery_fee)))}</span></div>` : ""}
<div class="row total"><span>TOTAL</span><span class="r">${esc(money(Number(order.total)))}</span></div>
<div class="sep"></div>
${
  order.payment_status === "pago"
    ? `<div class="row"><span>Pago${order.payment_method ? ` · ${esc(PAYMENT_LABEL[order.payment_method])}` : ""}</span><span class="r">${esc(
        money(Number(order.paid_amount ?? order.total)),
      )}</span></div>${
        Number(order.change_amount) > 0 ? `<div class="row"><span>Troco</span><span class="r">${esc(money(Number(order.change_amount)))}</span></div>` : ""
      }`
    : order.channel === "mesa"
      ? `<div class="row"><b>NA CONTA DA MESA</b></div>`
      : `<div class="row"><b>A PAGAR${order.channel === "entrega" ? " NA ENTREGA" : ""}</b></div>`
}
<div class="foot">${NON_FISCAL_NOTICE}<br>Obrigado e bom apetite!</div>`
      : "";

  const title = kind === "cozinha" ? "COZINHA" : esc(o.companyName);
  return `<!DOCTYPE html><html lang="pt"><head><meta charset="utf-8"><title>Pedido ${order.number}</title>
<style>
@page { size: 80mm auto; margin: 3mm; }
* { box-sizing: border-box; }
body { font-family: ui-monospace, "Courier New", monospace; font-size: 12px; color: #000; margin: 0; width: 74mm; }
h1 { font-size: 15px; text-align: center; margin: 0 0 2px; }
.num { font-size: ${kind === "cozinha" ? "34px" : "22px"}; font-weight: 700; text-align: center; margin: 4px 0; }
.meta { text-align: center; margin-bottom: 4px; }
.sep { border-top: 1px dashed #000; margin: 6px 0; }
.row { display: flex; justify-content: space-between; gap: 6px; }
.r { white-space: nowrap; }
.item { margin: 4px 0; ${kind === "cozinha" ? "font-size: 15px;" : ""} }
.det { padding-left: 18px; font-size: ${kind === "cozinha" ? "14px" : "11px"}; }
.note { padding-left: 18px; font-weight: 700; }
.total { font-size: 15px; font-weight: 700; margin-top: 2px; }
.foot { text-align: center; margin-top: 8px; font-size: 11px; }
.obs { font-weight: 700; margin-top: 4px; }
</style></head><body>
<h1>${title}</h1>
<div class="num">Pedido nº ${order.number}</div>
<div class="meta">${esc(order.channel === "mesa" && order.table_name ? order.table_name : CHANNEL_LABEL[order.channel])} · ${esc(when)}</div>
${customer}
<div class="sep"></div>
${lines}
${order.notes ? `<div class="obs">Obs.: ${esc(order.notes)}</div>` : ""}
${totals}
</body></html>`;
}

/* ------------------------------------------------------- Etapa 5: conta da mesa */
export type BillOrder = Pick<ReceiptOrder, "number" | "created_at" | "total" | "discount"> & { items: ReceiptItem[] };

/** Conta da mesa (todas as rondas não canceladas). Sem valor fiscal. */
export function buildBillHtml(o: {
  companyName: string;
  tableName: string;
  openedAt: string;
  guests: number | null;
  orders: BillOrder[];
  payments?: { method: PaymentMethod; amount: number }[];
  change?: number | null;
  closed: boolean;
  split?: number;
  money: (n: number) => string;
  locale: string;
}): string {
  const fmt = (d: string) =>
    new Date(d).toLocaleString(o.locale, { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const total = Math.round(o.orders.reduce((s, x) => s + Number(x.total), 0) * 100) / 100;
  const rounds = o.orders
    .map((ord) => {
      const items = ord.items
        .map((i) => {
          const det = itemDetails(i);
          return `<div class="item"><div class="row"><span><b>${i.quantity}×</b> ${esc(i.name)}</span><span class="r">${esc(
            o.money(Number(i.line_total)),
          )}</span></div>${det ? `<div class="det">${esc(det)}</div>` : ""}</div>`;
        })
        .join("");
      const disc = Number(ord.discount) > 0 ? `<div class="row"><span>Desconto</span><span class="r">−${esc(o.money(Number(ord.discount)))}</span></div>` : "";
      return `<div class="round">Ronda · pedido nº ${ord.number}</div>${items}${disc}`;
    })
    .join("");
  const n = o.split && o.split > 1 ? Math.floor(o.split) : 0;
  const perPerson = n ? `<div class="row"><span>Dividido por ${n}</span><span class="r">${esc(o.money(Math.ceil((total * 100) / n) / 100))} cada</span></div>` : "";
  const pays = (o.payments ?? [])
    .map((p) => `<div class="row"><span>${esc(PAYMENT_LABEL[p.method])}</span><span class="r">${esc(o.money(Number(p.amount)))}</span></div>`)
    .join("");
  return `<!DOCTYPE html><html lang="pt"><head><meta charset="utf-8"><title>Conta ${esc(o.tableName)}</title>
<style>
@page { size: 80mm auto; margin: 3mm; }
* { box-sizing: border-box; }
body { font-family: ui-monospace, "Courier New", monospace; font-size: 12px; color: #000; margin: 0; width: 74mm; }
h1 { font-size: 15px; text-align: center; margin: 0 0 2px; }
.num { font-size: 22px; font-weight: 700; text-align: center; margin: 4px 0; }
.meta { text-align: center; margin-bottom: 4px; }
.sep { border-top: 1px dashed #000; margin: 6px 0; }
.row { display: flex; justify-content: space-between; gap: 6px; }
.r { white-space: nowrap; }
.item { margin: 4px 0; }
.det { padding-left: 18px; font-size: 11px; }
.round { font-size: 11px; margin-top: 6px; text-decoration: underline; }
.total { font-size: 15px; font-weight: 700; margin-top: 2px; }
.foot { text-align: center; margin-top: 8px; font-size: 11px; }
</style></head><body>
<h1>${esc(o.companyName)}</h1>
<div class="num">${o.closed ? "Conta" : "Consulta de conta"} · ${esc(o.tableName)}</div>
<div class="meta">Aberta ${esc(fmt(o.openedAt))}${o.guests ? ` · ${o.guests} pessoa${o.guests === 1 ? "" : "s"}` : ""}</div>
<div class="sep"></div>
${rounds || "<div>Sem consumo.</div>"}
<div class="sep"></div>
<div class="row total"><span>TOTAL</span><span class="r">${esc(o.money(total))}</span></div>
${perPerson}
${pays ? `<div class="sep"></div>${pays}` : ""}
${Number(o.change) > 0 ? `<div class="row"><span>Troco</span><span class="r">${esc(o.money(Number(o.change)))}</span></div>` : ""}
<div class="foot">${NON_FISCAL_NOTICE}<br>Obrigado e volte sempre!</div>
</body></html>`;
}
