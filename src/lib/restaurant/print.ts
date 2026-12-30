/**
 * Restaurante · Etapa 3 — impressão do talão/comanda (30/12/2026).
 * Lê o pedido (RLS) e imprime por um iframe escondido, sem abrir janelas
 * (bloqueadores de pop-up não interferem). Funciona com impressora de talões
 * instalada no sistema ou com "Guardar como PDF".
 */
import { mdb } from "./menu-api";
import { buildReceiptHtml, type ReceiptItem, type ReceiptKind, type ReceiptOrder } from "./receipt";

export function printHtml(html: string) {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
  document.body.appendChild(frame);
  const doc = frame.contentWindow?.document;
  if (!doc) {
    frame.remove();
    throw new Error("Não foi possível preparar a impressão");
  }
  doc.open();
  doc.write(html);
  doc.close();
  const done = () => setTimeout(() => frame.remove(), 1000);
  frame.contentWindow!.addEventListener("afterprint", done, { once: true });
  setTimeout(() => {
    frame.contentWindow!.focus();
    frame.contentWindow!.print();
    // Alguns navegadores não disparam afterprint: remove na mesma depois de 60 s.
    setTimeout(() => frame.isConnected && frame.remove(), 60_000);
  }, 150);
}

export async function printOrder(o: {
  orderId: string;
  companyId: string;
  kind: ReceiptKind;
  money: (n: number) => string;
  locale: string;
}) {
  const [order, items, company] = await Promise.all([
    mdb("restaurant_orders").select("*").eq("id", o.orderId).eq("company_id", o.companyId).maybeSingle(),
    mdb("restaurant_order_items").select("*").eq("order_id", o.orderId).eq("company_id", o.companyId).order("position", { ascending: true }),
    mdb("companies").select("name").eq("id", o.companyId).maybeSingle(),
  ]);
  if (order.error) throw order.error;
  if (items.error) throw items.error;
  if (!order.data) throw new Error("Pedido não encontrado");
  printHtml(
    buildReceiptHtml({
      kind: o.kind,
      companyName: (company.data?.name as string | undefined) ?? "",
      order: order.data as ReceiptOrder,
      items: (items.data ?? []) as ReceiptItem[],
      money: o.money,
      locale: o.locale,
    }),
  );
}
