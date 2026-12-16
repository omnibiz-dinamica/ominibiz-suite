import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { deliveryMissingFields } from "../src/lib/tasks/delivery-report";

const dialog = readFileSync(new URL("../src/components/tasks/DeliveryReportDialog.tsx", import.meta.url), "utf8");
const api = readFileSync(new URL("../src/lib/tasks/delivery-report-api.ts", import.meta.url), "utf8");

describe("Relatório de entrega — gravação automática, assinatura e fotos (16/12/2026)", () => {
  test("'Obrigatório' só aparece nos campos que ainda faltam", () => {
    const empty = deliveryMissingFields({ before: [], after: [], answers: {}, supervisorName: " ", hasSignature: false });
    expect(empty.before && empty.after && empty.supervisor && empty.signature).toBe(true);
    expect(Object.values(empty.questions).every(Boolean)).toBe(true);
    const done = deliveryMissingFields({
      before: ["a"],
      after: ["b"],
      answers: { inspection_hatches: true, filters_placed: false, vbelts_replaced: true, dirty_filters: false },
      supervisorName: "Jan",
      hasSignature: true,
    });
    expect(done.before || done.after || done.supervisor || done.signature).toBe(false);
    expect(Object.values(done.questions).some(Boolean)).toBe(false);
    expect(dialog).toContain("missingFields.questions[qq.key] && <Required />");
    expect(dialog).toContain("required={missingFields.before}");
  });

  test("grava sozinho ao escrever e ao fechar, sem carregar em 'Guardar rascunho'", () => {
    expect(dialog).toContain("saveTimer.current = setTimeout(() => void flushRef.current(), 1000)");
    expect(dialog).toContain("if (!o) void flush();");
    expect(dialog).toContain("return () => void flushRef.current();");
  });

  test("a assinatura é guardada no rascunho e reposta ao reabrir", () => {
    expect(api).toContain("export async function saveDeliverySignatureDraft(");
    expect(dialog).toContain("r = await saveDeliverySignatureDraft(r, blob);");
    expect(dialog).toContain("await pad.fromDataURL(dataUrl, { ratio: 1, width: rect.width, height: rect.height });");
    // scroll no telemóvel não apaga o desenho
    expect(dialog).toContain("if (Math.round(rect.width) === lastWidth) return;");
  });

  test("fotos numa área com rolagem própria", () => {
    expect(dialog).toContain("max-h-56");
    expect(dialog).toContain("overflow-y-auto overscroll-contain");
  });
});
