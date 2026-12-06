/**
 * 06/12/2026 — SUP-2026-000352: regras puras dos documentos do colaborador
 * (estado, agrupamento, validação). Ver EmployeeDocumentsPanel.
 */
export type EmployeeDocType =
  "cc" | "tr" | "passport" | "driver_license" | "a1" | "health_card" | "limosa" | "other";

export type EmployeeDocument = {
  id: string;
  doc_type: EmployeeDocType;
  doc_label: string | null;
  number: string | null;
  valid_from: string | null;
  valid_until: string | null;
  status: "ativo" | "substituido" | "cancelado";
  cancelled_at: string | null;
  cancel_reason: string | null;
  notes: string | null;
  source: "manual" | "ficha" | "importado";
  created_at: string;
};

export type NewDocumentInput = {
  doc_type: "limosa" | "other";
  doc_label?: string;
  number?: string;
  valid_from?: string;
  valid_until?: string;
  notes?: string;
};

export const DOC_TYPE_LABEL: Record<EmployeeDocType, string> = {
  cc: "Cartão de Cidadão",
  tr: "Título de Residência",
  passport: "Passaporte",
  driver_license: "Carta de condução",
  a1: "A1",
  health_card: "Cartão de saúde",
  limosa: "Limosa",
  other: "Outro documento",
};

export function documentLabel(d: Pick<EmployeeDocument, "doc_type" | "doc_label">): string {
  return d.doc_type === "other" && d.doc_label ? d.doc_label : DOC_TYPE_LABEL[d.doc_type];
}

export type DocumentState = "valido" | "caducado" | "substituido" | "cancelado" | "sem_validade";

/** "Caducado" não se grava: é a validade antes de hoje (data local YYYY-MM-DD). */
export function documentState(
  d: Pick<EmployeeDocument, "status" | "valid_until">,
  today: string = new Date().toLocaleDateString("sv-SE"),
): DocumentState {
  if (d.status === "cancelado") return "cancelado";
  if (d.status === "substituido") return "substituido";
  if (!d.valid_until) return "sem_validade";
  return d.valid_until < today ? "caducado" : "valido";
}

const ORDER: EmployeeDocType[] = [
  "limosa",
  "cc",
  "tr",
  "passport",
  "driver_license",
  "a1",
  "health_card",
  "other",
];

/** Um grupo por tipo; dentro, o que está em vigor primeiro e depois o mais recente. */
export function groupDocuments(
  docs: EmployeeDocument[],
): { key: string; title: string; docs: EmployeeDocument[] }[] {
  const rank = (d: EmployeeDocument) => (d.status === "ativo" ? 0 : 1);
  return ORDER.map((t) => {
    const list = docs
      .filter((d) => d.doc_type === t)
      .sort((a, b) => rank(a) - rank(b) || b.created_at.localeCompare(a.created_at));
    return { key: t, title: t === "other" ? "Outros documentos" : DOC_TYPE_LABEL[t], docs: list };
  }).filter((g) => g.docs.length > 0);
}

export function validateNewDocument(input: NewDocumentInput): string[] {
  const errors: string[] = [];
  if (input.doc_type === "other" && (input.doc_label ?? "").trim().length < 2) {
    errors.push("Indique o nome do documento.");
  }
  if (input.doc_type === "limosa" && (!input.valid_from || !input.valid_until)) {
    errors.push("A Limosa precisa da data de início e da data de fim.");
  }
  if (input.valid_from && input.valid_until && input.valid_until < input.valid_from) {
    errors.push("A data de fim não pode ser antes do início.");
  }
  return errors;
}

// ---------------------------------------------------------------------
// 06/12/2026 — SUP-2026-000355: documentos a caducar e renovação.
// Regras no banco: docs/sql/documentos_caducar_20261206_aplicar.sql
// ---------------------------------------------------------------------
export type RenewalFields = {
  renewal_requested_at?: string | null;
  renewal_note?: string | null;
  submitted_at?: string | null;
  submitted_attachment_id?: string | null;
  submitted_note?: string | null;
};

/** Dias até à validade (negativo = já caducou); null sem validade. Datas locais YYYY-MM-DD. */
export function daysUntil(
  validUntil: string | null | undefined,
  today: string = new Date().toLocaleDateString("sv-SE"),
): number | null {
  if (!validUntil) return null;
  const a = Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1, +today.slice(8, 10));
  const b = Date.UTC(
    +validUntil.slice(0, 4),
    +validUntil.slice(5, 7) - 1,
    +validUntil.slice(8, 10),
  );
  return Math.round((b - a) / 86400000);
}

/** Mesmo escalão da tarefa diária: 30, 60 ou 90 dias (ou caducado). */
export function expiryLevel(daysLeft: number | null): "caducado" | 30 | 60 | 90 | null {
  if (daysLeft === null) return null;
  if (daysLeft < 0) return "caducado";
  if (daysLeft <= 30) return 30;
  if (daysLeft <= 60) return 60;
  if (daysLeft <= 90) return 90;
  return null;
}

export function expiryText(daysLeft: number | null): string | null {
  if (daysLeft === null) return null;
  if (daysLeft < 0) return `caducou há ${-daysLeft} ${-daysLeft === 1 ? "dia" : "dias"}`;
  if (daysLeft === 0) return "caduca hoje";
  if (daysLeft === 1) return "caduca amanhã";
  return `caduca em ${daysLeft} dias`;
}

/** Estado da renovação de um documento em vigor. */
export function renewalState(d: { status: string } & RenewalFields): "enviado" | "pedido" | null {
  if (d.status !== "ativo") return null;
  if (d.submitted_at) return "enviado";
  if (d.renewal_requested_at) return "pedido";
  return null;
}

/** Só a Limosa e "outro documento" se renovam no painel; os da ficha renovam-se no formulário. */
export function renewsInPanel(docType: EmployeeDocType): boolean {
  return docType === "limosa" || docType === "other";
}

/** O que o colaborador vê no Perfil: pedidos da gestão e documentos a ≤30 dias (ou caducados). */
export function documentsToRenewForEmployee<
  T extends Pick<EmployeeDocument, "status" | "valid_until"> & RenewalFields,
>(docs: T[], today: string = new Date().toLocaleDateString("sv-SE")): T[] {
  return docs
    .filter((d) => {
      if (d.status !== "ativo") return false;
      if (d.renewal_requested_at) return true;
      const left = daysUntil(d.valid_until, today);
      return left !== null && left <= 30;
    })
    .sort((a, b) => (a.valid_until ?? "9999").localeCompare(b.valid_until ?? "9999"));
}

export type RenewInput = {
  number?: string;
  valid_from?: string;
  valid_until?: string;
  notes?: string;
};

export function validateRenewal(
  doc: Pick<EmployeeDocument, "doc_type" | "valid_until">,
  input: RenewInput,
): string[] {
  const errors: string[] = [];
  if (!input.valid_until) errors.push("Indique a nova data de fim.");
  if (doc.doc_type === "limosa" && !input.valid_from)
    errors.push("A Limosa precisa da data de início.");
  if (input.valid_from && input.valid_until && input.valid_until < input.valid_from)
    errors.push("A data de fim não pode ser antes do início.");
  if (input.valid_until && doc.valid_until && input.valid_until <= doc.valid_until)
    errors.push("A nova validade tem de ser depois da atual.");
  return errors;
}

const RENEW_ERRORS: Record<string, string> = {
  not_allowed: "Só a gestão pode fazer isto.",
  document_not_found: "Documento não encontrado.",
  document_not_active: "Este documento já não está em vigor.",
  note_too_long: "A nota pode ter no máximo 500 caracteres.",
  renew_in_profile: "Este documento renova-se nos campos da ficha, acima.",
  valid_until_required: "Indique a nova data de fim.",
  valid_from_required: "A Limosa precisa da data de início.",
  dates_inverted: "A data de fim não pode ser antes do início.",
  renewal_not_later: "A nova validade tem de ser depois da atual.",
  file_not_found: "O ficheiro não foi carregado. Tente de novo.",
};

export function renewalErrorMessage(raw: string): string {
  for (const [code, text] of Object.entries(RENEW_ERRORS)) if (raw.includes(code)) return text;
  if (/function .*employee_document_|schema cache|renewal_requested_at|submitted_at/i.test(raw))
    return "A renovação de documentos ainda não está ativa neste sistema.";
  return raw;
}

/** Pasta do ficheiro no bucket employee-docs (o colaborador só escreve na sua). */
export function renewalUploadPath(
  companyId: string,
  userId: string,
  fileName: string,
  now = Date.now(),
): string {
  const safe = fileName.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(-120) || "documento";
  return `${companyId}/${userId}/${now}-renovacao-${safe}`;
}
