/**
 * Relatório de entrega (15/12/2026): leitura, rascunho, fotos, assinatura,
 * PDF e envio por e-mail a quem tirou as fotos. O banco valida tudo de novo
 * (docs/sql/relatorio_entrega_20261215_aplicar.sql).
 */
import { supabase } from "@/integrations/supabase/client";
import { currentLanguage, translator, type AppLanguage } from "@/i18n";
import { sendTransactionalEmail } from "@/lib/email/send";
import { buildAppUrl } from "@/lib/app-url";
import {
  DELIVERY_BUCKET,
  DELIVERY_MAX_PHOTOS,
  deliveryPath,
  deliveryPdfFileName,
  fitPhoto,
  type DeliveryAnswers,
  type DeliveryReport,
} from "@/lib/tasks/delivery-report";
import { buildDeliveryReportPdf, type PdfImage } from "@/lib/tasks/delivery-report-pdf";

// A tabela é nova e ainda não está nos tipos gerados.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const table = () => supabase.from("task_delivery_reports" as any) as any;
const bucket = () => supabase.storage.from(DELIVERY_BUCKET);

export async function fetchDeliveryReport(taskId: string): Promise<DeliveryReport | null> {
  const { data, error } = await table().select("*").eq("task_id", taskId).maybeSingle();
  if (error) throw error;
  return (data as DeliveryReport | null) ?? null;
}

export async function ensureDeliveryDraft(taskId: string, companyId: string): Promise<DeliveryReport> {
  const existing = await fetchDeliveryReport(taskId);
  if (existing) return existing;
  const { data, error } = await table().insert({ task_id: taskId, company_id: companyId }).select("*").single();
  if (error) {
    // Outra janela pode ter criado ao mesmo tempo: lê de novo.
    const again = await fetchDeliveryReport(taskId);
    if (again) return again;
    throw error;
  }
  return data as DeliveryReport;
}

/** Reduz a foto (lado maior 1600 px, JPEG) para não pesar no telemóvel nem no PDF. */
export async function compressPhoto(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/")) throw new Error("Envie uma imagem.");
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Não foi possível ler a imagem."));
      el.src = url;
    });
    const size = fitPhoto(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, size.width, size.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
    return blob ?? file;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function addDeliveryPhotos(
  report: DeliveryReport,
  kind: "antes" | "depois",
  files: File[],
): Promise<DeliveryReport> {
  const field = kind === "antes" ? "before_paths" : "after_paths";
  const current = report[field];
  if (current.length + files.length > DELIVERY_MAX_PHOTOS) {
    throw new Error(`Máximo de ${DELIVERY_MAX_PHOTOS} fotos.`);
  }
  const uploaded: string[] = [];
  try {
    for (const file of files) {
      const blob = await compressPhoto(file);
      const path = deliveryPath(report.company_id, report.task_id, kind, "jpg");
      const { error } = await bucket().upload(path, blob, { contentType: "image/jpeg", upsert: false });
      if (error) throw error;
      uploaded.push(path);
    }
    const { data, error } = await table()
      .update({ [field]: [...current, ...uploaded] })
      .eq("id", report.id)
      .select("*")
      .single();
    if (error) throw error;
    return data as DeliveryReport;
  } catch (e) {
    if (uploaded.length) await bucket().remove(uploaded);
    throw e;
  }
}

export async function removeDeliveryPhoto(
  report: DeliveryReport,
  kind: "antes" | "depois",
  path: string,
): Promise<DeliveryReport> {
  const field = kind === "antes" ? "before_paths" : "after_paths";
  const { data, error } = await table()
    .update({ [field]: report[field].filter((p) => p !== path) })
    .eq("id", report.id)
    .select("*")
    .single();
  if (error) throw error;
  await bucket().remove([path]);
  return data as DeliveryReport;
}

export async function saveDeliveryDraft(
  report: DeliveryReport,
  patch: { answers: DeliveryAnswers; notes: string; supervisorName: string },
): Promise<DeliveryReport> {
  const { data, error } = await table()
    .update({ answers: patch.answers, notes: patch.notes, supervisor_name: patch.supervisorName })
    .eq("id", report.id)
    .select("*")
    .single();
  if (error) throw error;
  return data as DeliveryReport;
}

/**
 * Guarda (ou apaga, com null) a assinatura do rascunho, para não se perder ao
 * fechar a janela. Cada versão vai para um ficheiro novo na pasta da tarefa;
 * a anterior é apagada (se falhar, fica apenas um ficheiro órfão privado).
 */
export async function saveDeliverySignatureDraft(report: DeliveryReport, signature: Blob | null): Promise<DeliveryReport> {
  let path: string | null = null;
  if (signature) {
    path = deliveryPath(report.company_id, report.task_id, "assinatura", "png");
    const up = await bucket().upload(path, signature, { contentType: "image/png", upsert: false });
    if (up.error) throw up.error;
  }
  const { data, error } = await table().update({ signature_path: path }).eq("id", report.id).select("*").single();
  if (error) {
    if (path) await bucket().remove([path]).catch(() => undefined);
    throw error;
  }
  if (report.signature_path && report.signature_path !== path) {
    await bucket().remove([report.signature_path]).catch(() => undefined);
  }
  return data as DeliveryReport;
}

export async function signedUrls(paths: string[], seconds = 60 * 30): Promise<Record<string, string>> {
  if (paths.length === 0) return {};
  const { data, error } = await bucket().createSignedUrls(paths, seconds);
  if (error) throw error;
  const out: Record<string, string> = {};
  for (const row of data ?? []) if (row.path && row.signedUrl) out[row.path] = row.signedUrl;
  return out;
}

async function blobToImage(blob: Blob, format: "JPEG" | "PNG"): Promise<PdfImage> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result));
    fr.onerror = () => reject(fr.error);
    fr.readAsDataURL(blob);
  });
  const size = await new Promise<{ width: number; height: number }>((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => resolve({ width: 400, height: 300 });
    img.src = dataUrl;
  });
  return { dataUrl, format, ...size };
}

async function downloadImage(path: string): Promise<PdfImage> {
  const { data, error } = await bucket().download(path);
  if (error || !data) throw error ?? new Error("Foto indisponível");
  return blobToImage(data, path.endsWith(".png") ? "PNG" : "JPEG");
}

async function loadLogo(url: string | null | undefined): Promise<PdfImage | null> {
  if (!url) return null;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    if (!/png|jpe?g/i.test(blob.type)) return null;
    return await blobToImage(blob, /png/i.test(blob.type) ? "PNG" : "JPEG");
  } catch {
    return null;
  }
}

export type SubmitInput = {
  report: DeliveryReport;
  answers: DeliveryAnswers;
  notes: string;
  supervisorName: string;
  signature: Blob;
  clientName: string;
  employeeName: string;
  timeZone: string;
};

/**
 * Envia o relatório: guarda a assinatura, gera o PDF na língua do sistema,
 * grava tudo de uma vez (o banco valida) e manda o PDF por e-mail a quem
 * tirou as fotos. Se o e-mail falhar, o relatório fica enviado na mesma.
 */
export async function submitDeliveryReport(input: SubmitInput): Promise<{ report: DeliveryReport; emailed: boolean }> {
  const { report } = input;
  const language: AppLanguage = currentLanguage();
  const sigPath = deliveryPath(report.company_id, report.task_id, "assinatura", "png");
  const pdfPath = deliveryPath(report.company_id, report.task_id, "relatorio", "pdf");
  const created: string[] = [];
  try {
    const sigUp = await bucket().upload(sigPath, input.signature, { contentType: "image/png", upsert: false });
    if (sigUp.error) throw sigUp.error;
    created.push(sigPath);

    const { data: company } = await supabase
      .from("companies")
      .select("name, logo_url, primary_color")
      .eq("id", report.company_id)
      .maybeSingle();

    const [before, after, signature, logo] = await Promise.all([
      Promise.all(report.before_paths.map(downloadImage)),
      Promise.all(report.after_paths.map(downloadImage)),
      blobToImage(input.signature, "PNG"),
      loadLogo(company?.logo_url),
    ]);

    const pdf = buildDeliveryReportPdf({
      language,
      reportNumber: report.report_number,
      date: new Date(),
      timeZone: input.timeZone,
      clientName: input.clientName,
      employeeName: input.employeeName,
      companyName: company?.name ?? "OmniBiz",
      primaryColor: company?.primary_color ?? null,
      logo,
      before,
      after,
      answers: input.answers,
      notes: input.notes,
      supervisorName: input.supervisorName.trim(),
      signature,
    });
    const pdfUp = await bucket().upload(pdfPath, new Blob([pdf.slice().buffer as ArrayBuffer], { type: "application/pdf" }), {
      contentType: "application/pdf",
      upsert: false,
    });
    if (pdfUp.error) throw pdfUp.error;
    created.push(pdfPath);

    const { data, error } = await table()
      .update({
        status: "enviado",
        answers: input.answers,
        notes: input.notes,
        supervisor_name: input.supervisorName,
        signature_path: sigPath,
        pdf_path: pdfPath,
        language,
      })
      .eq("id", report.id)
      .select("*")
      .single();
    if (error) throw error;
    const saved = data as DeliveryReport;
    const emailed = await emailDeliveryReport(saved, input.clientName, language).catch(() => false);
    return { report: saved, emailed };
  } catch (e) {
    if (created.length) await bucket().remove(created);
    throw e;
  }
}

const EMAIL_LINK_DAYS = 30;

/** Manda o link do PDF (30 dias) para o e-mail de quem enviou o relatório. */
export async function emailDeliveryReport(
  report: DeliveryReport,
  clientName: string,
  language: AppLanguage = currentLanguage(),
): Promise<boolean> {
  if (!report.pdf_path) return false;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) return false;
  const link = await signedUrls([report.pdf_path], EMAIL_LINK_DAYS * 86400);
  const t = translator(language);
  await sendTransactionalEmail({
    templateName: "delivery_report",
    recipientEmail: user.email,
    idempotencyKey: `delivery-report-${report.id}-${report.updated_at}`,
    triggerSource: "delivery_report",
    companyId: report.company_id,
    templateData: {
      language,
      clientName,
      reportNumber: report.report_number,
      downloadUrl: link[report.pdf_path],
      appUrl: buildAppUrl("/app/ponto"),
      days: EMAIL_LINK_DAYS,
      subject: `${t("Relatório de entrega")} — ${clientName}`,
    },
  });
  return true;
}

export async function openDeliveryPdf(report: DeliveryReport, clientName: string): Promise<void> {
  if (!report.pdf_path) throw new Error("O PDF ainda não existe.");
  const { data, error } = await bucket().createSignedUrl(report.pdf_path, 600, {
    download: deliveryPdfFileName(clientName, report.report_number),
  });
  if (error || !data) throw error ?? new Error("PDF indisponível");
  window.open(data.signedUrl, "_blank", "noopener,noreferrer");
}

/** Gestão: reabrir um relatório enviado para o funcionário corrigir. */
export async function reopenDeliveryReport(report: DeliveryReport): Promise<DeliveryReport> {
  const { data, error } = await table().update({ status: "rascunho" }).eq("id", report.id).select("*").single();
  if (error) throw error;
  return data as DeliveryReport;
}
