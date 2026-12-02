/**
 * 02/12/2026 — Recibo de pagamento largado na ficha do funcionário.
 * Segue exatamente o mesmo caminho do RH → Recibos (upload para "unassigned",
 * registo em payslips, mover para a pasta do funcionário e payslip_assign), para
 * que o recibo apareça no módulo Recibos e em "Meus recibos" como os outros.
 */
import { supabase } from "@/integrations/supabase/client";
import { extractPdfText, parsePayslipText, type ParsedPayslip } from "@/lib/payslip-parser";

export function isPdfFile(file: File): boolean {
  return file.type === "application/pdf" || /\.pdf$/i.test(file.name);
}

/** Lê o PDF para sugerir mês/ano (e valores). Nunca lança: devolve null se não conseguir. */
export async function readPayslipPdf(file: File): Promise<ParsedPayslip | null> {
  if (!isPdfFile(file)) return null;
  try {
    return parsePayslipText(await extractPdfText(file));
  } catch {
    return null;
  }
}

export async function uploadPayslipForEmployee(
  file: File,
  opts: {
    companyId: string;
    uploaderId: string;
    userId: string;
    periodYear: number | null;
    periodMonth: number | null;
    parsed?: ParsedPayslip | null;
  },
): Promise<void> {
  if (!isPdfFile(file)) throw new Error("O recibo tem de ser PDF.");
  const parsed = opts.parsed ?? null;
  const tmpPath = `${opts.companyId}/unassigned/${crypto.randomUUID()}.pdf`;
  const up = await supabase.storage.from("payslips").upload(tmpPath, file, { contentType: "application/pdf" });
  if (up.error) throw up.error;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = supabase as any;
  const ins = await db
    .from("payslips")
    .insert({
      company_id: opts.companyId,
      uploaded_by: opts.uploaderId,
      storage_path: tmpPath,
      original_filename: file.name,
      mime_type: "application/pdf",
      size_bytes: file.size,
      period_year: opts.periodYear,
      period_month: opts.periodMonth,
      employee_name_detected: parsed?.employee_name_detected ?? null,
      gross_amount: parsed?.gross_amount ?? null,
      net_amount: parsed?.net_amount ?? null,
      parse_confidence: parsed?.parse_confidence ?? null,
      parse_raw: parsed ? { text_excerpt: parsed.text.slice(0, 1000) } : {},
    })
    .select("id")
    .single();
  if (ins.error) {
    await supabase.storage.from("payslips").remove([tmpPath]);
    throw ins.error;
  }
  const id = (ins.data as { id: string }).id;

  const period = `${opts.periodYear ?? "sem-periodo"}-${String(opts.periodMonth ?? 0).padStart(2, "0")}`;
  const finalPath = `${opts.companyId}/${opts.userId}/${period}/${crypto.randomUUID()}.pdf`;
  const mv = await supabase.storage.from("payslips").move(tmpPath, finalPath);
  if (mv.error) throw new Error(`Recibo gravado em RH → Recibos, mas não foi associado: ${mv.error.message}`);
  const pathUpd = await db.from("payslips").update({ storage_path: finalPath }).eq("id", id);
  if (pathUpd.error) throw new Error(`Recibo gravado em RH → Recibos, mas não foi associado: ${pathUpd.error.message}`);
  const assign = await db.rpc("payslip_assign", { _id: id, _user_id: opts.userId });
  if (assign.error) throw new Error(`Recibo gravado em RH → Recibos, mas não foi associado: ${assign.error.message}`);
}
