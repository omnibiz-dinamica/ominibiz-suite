/**
 * PDF do relatório de entrega (15/12/2026), no formato do modelo
 * "Oplevering dampkappen": cabeçalho com logótipo e dados, fotos antes e depois
 * (2 por linha), respostas, observações e assinatura, "página X de Y".
 * Sempre na língua do sistema de quem envia.
 */
import jsPDF from "jspdf";
import { translator, dateLocale, type AppLanguage } from "@/i18n";
import { DELIVERY_QUESTIONS, deliveryNumberLabel, type DeliveryAnswers } from "@/lib/tasks/delivery-report";

export type PdfImage = { dataUrl: string; width: number; height: number; format: "JPEG" | "PNG" };

export type DeliveryPdfInput = {
  language: AppLanguage;
  reportNumber: number | null;
  date: Date;
  timeZone: string;
  clientName: string;
  employeeName: string;
  companyName: string;
  primaryColor?: string | null;
  logo?: PdfImage | null;
  before: PdfImage[];
  after: PdfImage[];
  answers: DeliveryAnswers;
  notes: string | null;
  supervisorName: string;
  signature: PdfImage | null;
};

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const M = 42;
const CONTENT_W = PAGE_W - M * 2;

function hexToRgb(hex: string | null | undefined): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex ?? "");
  if (!m) return [79, 166, 211];
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function fit(img: { width: number; height: number }, maxW: number, maxH: number) {
  const k = Math.min(maxW / img.width, maxH / img.height, 1);
  return { w: img.width * k, h: img.height * k };
}

export function buildDeliveryReportPdf(input: DeliveryPdfInput): Uint8Array {
  const t = translator(input.language);
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const [r, g, b] = hexToRgb(input.primaryColor);
  const dateText = new Intl.DateTimeFormat(dateLocale(input.language), {
    timeZone: input.timeZone,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(input.date);

  const section = (y: number, title: string) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    doc.setTextColor(30, 30, 30);
    doc.text(title, M, y);
    doc.setDrawColor(30, 30, 30);
    doc.setLineWidth(0.8);
    doc.line(M, y + 5, M + CONTENT_W, y + 5);
    return y + 18;
  };

  // ---- Página 1: cabeçalho
  doc.setFillColor(r, g, b);
  doc.rect(M, 40, CONTENT_W, 6, "F");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(20);
  doc.setTextColor(20, 20, 20);
  doc.text(t("Relatório de entrega"), M, 84);
  if (input.logo) {
    const s = fit(input.logo, 70, 50);
    doc.addImage(input.logo.dataUrl, input.logo.format, M + CONTENT_W - s.w, 56, s.w, s.h);
  } else {
    doc.setFontSize(9);
    doc.setTextColor(120, 120, 120);
    doc.text(input.companyName, M + CONTENT_W, 70, { align: "right" });
  }

  const meta: [string, string][] = [
    [t("Data"), dateText],
    [t("N.º do relatório"), deliveryNumberLabel(input.reportNumber)],
    [t("Cliente"), input.clientName],
    [t("Funcionário"), input.employeeName],
  ];
  doc.setFontSize(9);
  let y = 112;
  for (const [k, v] of meta) {
    doc.setTextColor(60, 60, 60);
    doc.text(k, M, y);
    doc.text(`: ${v}`, M + 90, y);
    y += 14;
  }

  // ---- Fotos
  const photoBlock = (startY: number, title: string, imgs: PdfImage[]) => {
    let yy = startY;
    doc.setFontSize(9);
    doc.setTextColor(60, 60, 60);
    doc.text(title, M + 4, yy);
    yy += 8;
    const boxTop = yy;
    const cellW = (CONTENT_W - 36) / 2;
    const cellH = 210;
    const rows = Math.max(1, Math.ceil(imgs.length / 2));
    let rowTop = boxTop + 12;
    doc.setFillColor(238, 238, 238);
    for (let row = 0; row < rows; row++) {
      if (rowTop + cellH > PAGE_H - 60) {
        doc.addPage();
        rowTop = 60;
      }
      doc.rect(M, rowTop - 12, CONTENT_W, cellH + 24, "F");
      for (let col = 0; col < 2; col++) {
        const img = imgs[row * 2 + col];
        if (!img) continue;
        const s = fit(img, cellW, cellH);
        const x = M + 12 + col * (cellW + 12) + (cellW - s.w) / 2;
        doc.addImage(img.dataUrl, img.format, x, rowTop, s.w, s.h, undefined, "FAST");
      }
      rowTop += cellH + 24;
    }
    return rowTop;
  };

  y = section(y + 18, t("Trabalhos realizados"));
  photoBlock(y, t("Fotos antes"), input.before);
  doc.addPage();
  photoBlock(section(60, t("Trabalhos realizados")), t("Fotos depois"), input.after);

  // ---- Respostas e observações
  doc.addPage();
  y = section(60, t("Faturação"));
  doc.setFontSize(9);
  for (const q of DELIVERY_QUESTIONS) {
    const v = input.answers[q.key];
    doc.setTextColor(40, 40, 40);
    const lines = doc.splitTextToSize(t(q.label), CONTENT_W * 0.6);
    doc.text(lines, M + 4, y);
    doc.text(v === true ? t("Sim") : v === false ? t("Não") : "—", M + CONTENT_W * 0.62, y);
    y += 12 * lines.length + 10;
  }
  y = section(y + 10, t("Observações / particularidades"));
  doc.setFontSize(9);
  doc.setTextColor(40, 40, 40);
  const noteLines = doc.splitTextToSize(input.notes?.trim() || "—", CONTENT_W - 8);
  doc.text(noteLines, M + 4, y);
  y += noteLines.length * 12 + 20;

  // ---- Assinatura
  if (y > PAGE_H - 260) {
    doc.addPage();
    y = 60;
  }
  y = section(y, t("Assinatura"));
  doc.setFontSize(9);
  doc.setTextColor(40, 40, 40);
  doc.text(t("O cliente concorda com os trabalhos realizados."), M + 4, y);
  y += 22;
  doc.setFillColor(238, 238, 238);
  doc.rect(M, y - 11, CONTENT_W, 18, "F");
  doc.text(t("Nome do supervisor"), M + 4, y);
  doc.text(input.supervisorName, M + CONTENT_W / 2, y);
  y += 22;
  doc.text(t("Assinatura"), M + 4, y);
  if (input.signature) {
    const s = fit(input.signature, CONTENT_W / 2 - 10, 110);
    doc.setDrawColor(225, 225, 225);
    doc.rect(M + CONTENT_W / 2, y - 8, CONTENT_W / 2, 120);
    doc.addImage(input.signature.dataUrl, input.signature.format, M + CONTENT_W / 2 + 5, y - 3, s.w, s.h);
  }
  y += 130;
  doc.setDrawColor(200, 200, 200);
  doc.line(M, y, M + CONTENT_W, y);

  // ---- Rodapé "página X de Y"
  const total = doc.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    doc.setFontSize(7);
    doc.setTextColor(130, 130, 130);
    doc.text(t("página {{n}} de {{total}}", { n: i, total }), PAGE_W / 2, PAGE_H - 24, { align: "center" });
  }
  return new Uint8Array(doc.output("arraybuffer"));
}
