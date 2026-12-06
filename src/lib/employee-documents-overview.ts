/**
 * OmniBiz · 06/12/2026 — SUP-2026-000354: separador "Documentos" na lista de Usuários.
 * Ver de todos os colaboradores um tipo de documento (ex.: a data de fim do A1),
 * filtrar por válidos / a caducar / caducados / sem documento e exportar.
 * Fonte: employee_documents (SUP-352), que espelha os campos da ficha.
 */
import { daysUntil } from "@/lib/employee-documents";

export type OverviewDoc = {
  id: string;
  profile_id: string;
  doc_type: string;
  doc_label: string | null;
  number: string | null;
  valid_from: string | null;
  valid_until: string | null;
  status: string; // ativo | substituido | cancelado
  cancel_reason?: string | null;
};

export type OverviewPerson = { id: string; name: string };

export type DocFilterType =
  "all" | "main" | "passport" | "driver_license" | "a1" | "health_card" | "limosa" | "other";
export type DocFilterState = "all" | "valid" | "expiring" | "expired" | "missing";

export const DOC_FILTER_TYPES: { v: DocFilterType; l: string }[] = [
  { v: "all", l: "Todos os documentos" },
  { v: "main", l: "CC / Título de Residência" },
  { v: "passport", l: "Passaporte" },
  { v: "driver_license", l: "Carta de condução" },
  { v: "a1", l: "A1" },
  { v: "health_card", l: "Cartão de saúde" },
  { v: "limosa", l: "Limosa" },
  { v: "other", l: "Outros documentos" },
];

const TYPE_LABEL: Record<string, string> = {
  cc: "Cartão de Cidadão",
  tr: "Título de Residência",
  passport: "Passaporte",
  driver_license: "Carta de condução",
  a1: "A1",
  health_card: "Cartão de saúde",
  limosa: "Limosa",
};

export function overviewDocLabel(d: Pick<OverviewDoc, "doc_type" | "doc_label">): string {
  return TYPE_LABEL[d.doc_type] ?? (d.doc_label?.trim() || "Outro documento");
}

export function matchesDocType(docType: string, filter: DocFilterType): boolean {
  if (filter === "all") return true;
  if (filter === "main") return docType === "cc" || docType === "tr";
  return docType === filter;
}

export type DocState =
  "valido" | "a_caducar" | "caducado" | "sem_validade" | "substituido" | "cancelado";

export function overviewState(
  d: Pick<OverviewDoc, "status" | "valid_until">,
  today: string,
): DocState {
  if (d.status === "cancelado") return "cancelado";
  if (d.status === "substituido") return "substituido";
  const left = daysUntil(d.valid_until, today);
  if (left === null) return "sem_validade";
  if (left < 0) return "caducado";
  if (left <= 30) return "a_caducar";
  return "valido";
}

export const STATE_LABEL: Record<DocState, string> = {
  valido: "Válido",
  a_caducar: "A caducar (≤ 30 dias)",
  caducado: "Caducado",
  sem_validade: "Sem validade",
  substituido: "Substituído",
  cancelado: "Cancelado",
};

export type OverviewRow = {
  key: string;
  profileId: string;
  name: string;
  doc: OverviewDoc | null; // null = não tem este documento
  label: string;
  state: DocState | "sem_documento";
};

export function buildDocumentsOverview(
  people: OverviewPerson[],
  docs: OverviewDoc[],
  opts: { type: DocFilterType; state: DocFilterState; includeHistory: boolean },
  today: string = new Date().toLocaleDateString("sv-SE"),
): OverviewRow[] {
  const ids = new Set(people.map((p) => p.id));
  const nameOf = new Map(people.map((p) => [p.id, p.name]));
  const typed = docs.filter((d) => ids.has(d.profile_id) && matchesDocType(d.doc_type, opts.type));

  if (opts.state === "missing") {
    if (opts.type === "all") return [];
    const has = new Set(typed.filter((d) => d.status === "ativo").map((d) => d.profile_id));
    const label = DOC_FILTER_TYPES.find((t) => t.v === opts.type)?.l ?? "Documento";
    return people
      .filter((p) => !has.has(p.id))
      .map((p) => ({
        key: `missing-${p.id}`,
        profileId: p.id,
        name: p.name,
        doc: null,
        label,
        state: "sem_documento" as const,
      }));
  }

  return typed
    .filter((d) => opts.includeHistory || d.status === "ativo")
    .map((d) => ({
      key: d.id,
      profileId: d.profile_id,
      name: nameOf.get(d.profile_id) ?? "Sem nome",
      doc: d,
      label: overviewDocLabel(d),
      state: overviewState(d, today) as DocState,
    }))
    .filter((r) => {
      if (opts.state === "all") return true;
      if (opts.state === "valid")
        return r.state === "valido" || r.state === "a_caducar" || r.state === "sem_validade";
      if (opts.state === "expiring") return r.state === "a_caducar";
      return r.state === "caducado";
    })
    .sort(
      (a, b) =>
        a.name.localeCompare(b.name, "pt") ||
        a.label.localeCompare(b.label, "pt") ||
        (b.doc?.valid_until ?? "").localeCompare(a.doc?.valid_until ?? ""),
    );
}

/** Para "Extrair documentos": validade do documento em vigor de um tipo, por pessoa. */
export function activeDocValidity(
  docs: OverviewDoc[],
  profileId: string,
  category: string,
  today: string = new Date().toLocaleDateString("sv-SE"),
): "valid" | "expired" | "none" {
  const mine = docs.filter(
    (d) => d.profile_id === profileId && d.status === "ativo" && d.doc_type === category,
  );
  if (mine.length === 0) return "none";
  const valid = mine.some((d) => !d.valid_until || d.valid_until >= today);
  return valid ? "valid" : "expired";
}

/** Categorias de anexo que correspondem a um documento com validade. */
export const VALIDITY_CATEGORIES = new Set([
  "cc",
  "tr",
  "passport",
  "driver_license",
  "a1",
  "health_card",
]);
