/**
 * Relatório de entrega da tarefa (15/12/2026): fotos antes / depois,
 * perguntas Sim / Não, observações, nome e assinatura do supervisor do cliente.
 * Para já ligado nos clientes de Coifa (opção no cliente e na tarefa).
 *
 * Regras puras (sem Supabase), iguais às do banco
 * (docs/sql/relatorio_entrega_20261215_aplicar.sql).
 */

export const DELIVERY_BUCKET = "task-delivery";
export const DELIVERY_MAX_PHOTOS = 20;
export const DELIVERY_PHOTO_MAX_SIDE = 1600;
export const DELIVERY_NOTES_MAX = 4000;
export const DELIVERY_NAME_MAX = 200;

/** As 4 perguntas do modelo "Oplevering dampkappen" (texto-base em português, traduzido por tr()). */
export const DELIVERY_QUESTIONS = [
  { key: "inspection_hatches", label: "Tampas de inspeção colocadas?" },
  { key: "filters_placed", label: "Filtros colocados?" },
  { key: "vbelts_replaced", label: "Correias em V substituídas?" },
  { key: "dirty_filters", label: "Há filtros sujos que precisam de ser substituídos?" },
] as const;

export type DeliveryQuestionKey = (typeof DELIVERY_QUESTIONS)[number]["key"];
export type DeliveryAnswers = Partial<Record<DeliveryQuestionKey, boolean>>;
export type DeliveryStatus = "rascunho" | "enviado";

export type DeliveryReport = {
  id: string;
  company_id: string;
  task_id: string;
  status: DeliveryStatus;
  report_number: number | null;
  before_paths: string[];
  after_paths: string[];
  answers: DeliveryAnswers;
  notes: string | null;
  supervisor_name: string | null;
  signature_path: string | null;
  pdf_path: string | null;
  language: string | null;
  submitted_at: string | null;
  submitted_by: string | null;
  created_by: string | null;
  updated_at: string;
};

/** A tarefa manda (true/false); se estiver vazia, segue o cliente. */
export function deliveryReportRequired(
  task: { delivery_report_required?: boolean | null } | null | undefined,
  client: { delivery_report_required?: boolean | null } | null | undefined,
): boolean {
  if (task?.delivery_report_required === true) return true;
  if (task?.delivery_report_required === false) return false;
  return client?.delivery_report_required === true;
}

export type DeliveryDraft = {
  before: string[];
  after: string[];
  answers: DeliveryAnswers;
  supervisorName: string;
  hasSignature: boolean;
};

/** O que falta para poder enviar (texto-base em português; vazio = pode enviar). */
export function deliveryMissing(d: DeliveryDraft): string[] {
  const out: string[] = [];
  if (d.before.length === 0) out.push("Fotos antes");
  if (d.after.length === 0) out.push("Fotos depois");
  if (DELIVERY_QUESTIONS.some((q) => typeof d.answers[q.key] !== "boolean")) out.push("Responda a todas as perguntas");
  if (!d.supervisorName.trim()) out.push("Nome do supervisor");
  if (!d.hasSignature) out.push("Assinatura do supervisor");
  return out;
}

/** Que campos ainda faltam (para esconder o "Obrigatório" quando preenchido). */
export function deliveryMissingFields(d: DeliveryDraft): {
  before: boolean;
  after: boolean;
  questions: Record<string, boolean>;
  supervisor: boolean;
  signature: boolean;
} {
  const questions: Record<string, boolean> = {};
  for (const q of DELIVERY_QUESTIONS) questions[q.key] = typeof d.answers[q.key] !== "boolean";
  return {
    before: d.before.length === 0,
    after: d.after.length === 0,
    questions,
    supervisor: !d.supervisorName.trim(),
    signature: !d.hasSignature,
  };
}

export function deliveryFolder(companyId: string, taskId: string): string {
  return `${companyId}/${taskId}/`;
}

/** Caminho de um ficheiro novo, sempre dentro da pasta da tarefa (o banco recusa outros). */
export function deliveryPath(
  companyId: string,
  taskId: string,
  kind: "antes" | "depois" | "assinatura" | "relatorio",
  ext: string,
  id: string = crypto.randomUUID(),
): string {
  const clean = ext.replace(/[^a-z0-9]/gi, "").toLowerCase() || "jpg";
  return `${deliveryFolder(companyId, taskId)}${kind}-${id}.${clean}`;
}

export function isInTaskFolder(path: string, companyId: string, taskId: string): boolean {
  return path.startsWith(deliveryFolder(companyId, taskId));
}

/** Número do relatório como no modelo ("FAC 432" → aqui "N.º 432"). */
export function deliveryNumberLabel(n: number | null | undefined): string {
  return n ? String(n) : "—";
}

/** Nome do PDF, sem caracteres estranhos. */
export function deliveryPdfFileName(clientName: string | null | undefined, n: number | null | undefined): string {
  const base = (clientName ?? "cliente")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^\w]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 60);
  return `Relatorio_entrega_${base || "cliente"}_${n ?? "rascunho"}.pdf`;
}

/** Tamanho final de uma foto reduzida, mantendo a proporção. */
export function fitPhoto(width: number, height: number, maxSide = DELIVERY_PHOTO_MAX_SIDE) {
  const side = Math.max(width, height);
  if (side <= maxSide) return { width, height };
  const k = maxSide / side;
  return { width: Math.round(width * k), height: Math.round(height * k) };
}
