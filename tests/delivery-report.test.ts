import { describe, expect, mock, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  DELIVERY_QUESTIONS,
  deliveryMissing,
  deliveryPath,
  deliveryPdfFileName,
  deliveryReportRequired,
  fitPhoto,
  isInTaskFolder,
} from "../src/lib/tasks/delivery-report";

mock.module("@/integrations/supabase/client", () => ({ supabase: { rpc: async () => ({}) } }));

const C = "00000000-0000-0000-0000-0000000000c1";
const T = "00000000-0000-0000-0000-0000000000f1";

describe("Relatório de entrega — regras (15/12/2026)", () => {
  test("a tarefa manda; vazio segue o cliente", () => {
    expect(deliveryReportRequired({ delivery_report_required: null }, { delivery_report_required: true })).toBe(true);
    expect(deliveryReportRequired({ delivery_report_required: false }, { delivery_report_required: true })).toBe(false);
    expect(deliveryReportRequired({ delivery_report_required: true }, { delivery_report_required: false })).toBe(true);
    expect(deliveryReportRequired(null, null)).toBe(false);
  });

  test("o que falta para enviar (igual ao banco)", () => {
    const full = {
      before: ["a"],
      after: ["b"],
      answers: { inspection_hatches: true, filters_placed: false, vbelts_replaced: true, dirty_filters: false },
      supervisorName: "Basit Hanif",
      hasSignature: true,
    };
    expect(deliveryMissing(full)).toEqual([]);
    expect(deliveryMissing({ ...full, before: [] })).toContain("Fotos antes");
    expect(deliveryMissing({ ...full, after: [] })).toContain("Fotos depois");
    expect(deliveryMissing({ ...full, answers: { inspection_hatches: true } })).toContain("Responda a todas as perguntas");
    expect(deliveryMissing({ ...full, supervisorName: "   " })).toContain("Nome do supervisor");
    expect(deliveryMissing({ ...full, hasSignature: false })).toContain("Assinatura do supervisor");
  });

  test("as 4 perguntas do modelo, com as mesmas chaves que o banco valida", () => {
    const sql = readFileSync("docs/sql/relatorio_entrega_20261215_aplicar.sql", "utf8");
    expect(DELIVERY_QUESTIONS.map((q) => q.key)).toEqual([
      "inspection_hatches",
      "filters_placed",
      "vbelts_replaced",
      "dirty_filters",
    ]);
    expect(sql).toContain("ARRAY['inspection_hatches','filters_placed','vbelts_replaced','dirty_filters']");
  });

  test("ficheiros sempre na pasta da tarefa; nome do PDF limpo; foto reduzida", () => {
    const p = deliveryPath(C, T, "antes", "JPG", "x");
    expect(p).toBe(`${C}/${T}/antes-x.jpg`);
    expect(isInTaskFolder(p, C, T)).toBe(true);
    expect(isInTaskFolder(`${C}/outra/antes-x.jpg`, C, T)).toBe(false);
    expect(deliveryPdfFileName("KFC Freiham (Store 823)", 432)).toBe("Relatorio_entrega_KFC_Freiham_Store_823_432.pdf");
    expect(fitPhoto(4000, 3000)).toEqual({ width: 1600, height: 1200 });
    expect(fitPhoto(800, 600)).toEqual({ width: 800, height: 600 });
  });
});

describe("Relatório de entrega — PDF na língua do sistema", () => {
  // JPEG 4x3 verdadeiro (as fotos do relatório são JPEG; o jsPDF embute-o sem descodificar)
  const px =
    "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA0JCgsKCA0LCgsODg0PEyAVExISEyccHhcgLikxMC4pLSwzOko+MzZGNywtQFdBRkxOUlNSMj5aYVpQYEpRUk//2wBDAQ4ODhMREyYVFSZPNS01T09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT0//wAARCAADAAQDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwCSiiivBPbP/9k=";
  const img = { dataUrl: px, width: 4, height: 3, format: "JPEG" as const };
  for (const [language, title, page] of [
    ["nl-BE", "Opleveringsrapport", "pagina 1 van"],
    ["fr-BE", "Rapport de livraison", "page 1 sur"],
    ["pt-BR", "Relatório de entrega", "página 1 de"],
  ] as const) {
    test(`${language}: título e rodapé traduzidos`, async () => {
      const { buildDeliveryReportPdf } = await import("../src/lib/tasks/delivery-report-pdf");
      const bytes = buildDeliveryReportPdf({
        language,
        reportNumber: 432,
        date: new Date("2026-12-14T01:56:43Z"),
        timeZone: "Europe/Brussels",
        clientName: "KFC Freiham",
        employeeName: "Eduardo",
        companyName: "Grupo",
        before: [img, img, img],
        after: [img],
        answers: { inspection_hatches: false, filters_placed: false, vbelts_replaced: false, dirty_filters: false },
        notes: null,
        supervisorName: "Basit Hanif",
        signature: img,
      });
      expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe("%PDF-");
      const raw = new TextDecoder("latin1").decode(bytes);
      expect(raw).toContain(title.normalize("NFC").replace("ó", "\xf3"));
      expect(raw).toContain(page.replace("á", "\xe1"));
      expect(raw).toContain("Basit Hanif");
    });
  }
});

describe("Relatório de entrega — ligações no ecrã e no banco", () => {
  const ponto = readFileSync("src/routes/app.ponto.tsx", "utf8");
  const form = readFileSync("src/components/tasks/page/task-form.tsx", "utf8");
  const clientes = readFileSync("src/routes/app.clientes.tsx", "utf8");
  const dialog = readFileSync("src/components/tasks/DeliveryReportDialog.tsx", "utf8");
  const sql = readFileSync("docs/sql/relatorio_entrega_20261215_aplicar.sql", "utf8");
  const undo = readFileSync("docs/sql/relatorio_entrega_20261215_desfazer.sql", "utf8");
  const registry = readFileSync("src/lib/email-templates/registry.ts", "utf8");

  test("botão na tarefa em andamento e no histórico; gestão vê na edição", () => {
    expect(ponto.match(/<DeliveryReportButton/g)?.length).toBe(2);
    expect(form).toContain("<DeliveryReportButton");
    expect(form).toContain("canFill={false}");
  });

  test("opção no cliente e na tarefa só depois do SQL aplicado; nunca vai para a série", () => {
    expect(clientes).toContain("deliveryFeature ? { delivery_report_required: deliveryRequired }");
    expect(form).toContain('<SelectItem value="inherit">Segue o cliente</SelectItem>');
    const rec = form.slice(form.indexOf('from("task_recurrences"'), form.indexOf('from("task_recurrences"') + 900);
    expect(rec).not.toContain("delivery_report_required");
  });

  test("janela: câmara e galeria, Sim/Não, assinatura e envio bloqueado até estar completo", () => {
    expect(dialog).toContain('capture="environment"');
    expect(dialog).toContain("multiple");
    expect(dialog).toContain("new SignaturePad(");
    expect(dialog).toContain("disabled={busy || missing.length > 0}");
  });

  test("banco: RLS, bucket privado, validação no envio, histórico e desfazer", () => {
    expect(sql).toContain("ENABLE ROW LEVEL SECURITY");
    // O bucket cria-se no ecrã Storage (o Lovable recusa INSERT em storage.buckets).
    expect(sql).not.toMatch(/INSERT INTO storage\.buckets/);
    expect(sql).toContain("crie primeiro o bucket task-delivery");
    expect(sql).toContain("tem de ser privado");
    expect(sql).toContain("Faltam as fotos de antes");
    expect(sql).toContain("delivery_report_submitted");
    expect(sql).toContain("PARAR");
    expect(undo).toContain("DROP TABLE public.task_delivery_reports");
    expect(registry).toContain("delivery_report: deliveryReportTemplate");
  });
});
