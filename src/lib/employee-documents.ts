/**
 * 06/12/2026 — SUP-2026-000352: regras puras dos documentos do colaborador
 * (estado, agrupamento, validação). Ver EmployeeDocumentsPanel.
 */
export type EmployeeDocType = "cc" | "tr" | "passport" | "driver_license" | "a1" | "health_card" | "limosa" | "other";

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

const ORDER: EmployeeDocType[] = ["limosa", "cc", "tr", "passport", "driver_license", "a1", "health_card", "other"];

/** Um grupo por tipo; dentro, o que está em vigor primeiro e depois o mais recente. */
export function groupDocuments(docs: EmployeeDocument[]): { key: string; title: string; docs: EmployeeDocument[] }[] {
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
