import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { documentLabel, documentState, groupDocuments, validateNewDocument, type EmployeeDocument } from "../src/lib/employee-documents";

const doc = (p: Partial<EmployeeDocument>): EmployeeDocument => ({
  id: crypto.randomUUID(), doc_type: "tr", doc_label: null, number: "B1", valid_from: null, valid_until: "2027-01-01",
  status: "ativo", cancelled_at: null, cancel_reason: null, notes: null, source: "ficha", created_at: "2026-12-06T10:00:00Z", ...p,
});

describe("SUP-352 — documentos do colaborador", () => {
  test("caducado é calculado pela validade; substituído e cancelado prevalecem", () => {
    expect(documentState(doc({ valid_until: "2026-11-01" }), "2026-12-06")).toBe("caducado");
    expect(documentState(doc({ valid_until: "2026-12-06" }), "2026-12-06")).toBe("valido");
    expect(documentState(doc({ status: "substituido", valid_until: "2020-01-01" }), "2026-12-06")).toBe("substituido");
    expect(documentState(doc({ status: "cancelado" }), "2026-12-06")).toBe("cancelado");
    expect(documentState(doc({ valid_until: null }), "2026-12-06")).toBe("sem_validade");
  });
  test("TR caducado continua registado ao lado do novo (em vigor primeiro)", () => {
    const g = groupDocuments([
      doc({ number: "OLD", status: "substituido", created_at: "2026-01-01T00:00:00Z" }),
      doc({ number: "NEW", created_at: "2026-12-06T00:00:00Z" }),
      doc({ doc_type: "limosa", number: null }),
    ]);
    expect(g.map((x) => x.key)).toEqual(["limosa", "tr"]);
    expect(g[1].docs.map((d) => d.number)).toEqual(["NEW", "OLD"]);
  });
  test("outro documento usa o nome dado; validações de Limosa e datas", () => {
    expect(documentLabel({ doc_type: "other", doc_label: "Certificado VCA" })).toBe("Certificado VCA");
    expect(validateNewDocument({ doc_type: "other" })).toHaveLength(1);
    expect(validateNewDocument({ doc_type: "limosa", valid_from: "2026-12-01" })).toHaveLength(1);
    expect(validateNewDocument({ doc_type: "limosa", valid_from: "2026-12-10", valid_until: "2026-12-01" })).toHaveLength(1);
    expect(validateNewDocument({ doc_type: "limosa", valid_from: "2026-12-01", valid_until: "2027-03-01" })).toEqual([]);
  });

  const sql = readFileSync("docs/sql/documentos_colaborador_historico_20261206_aplicar.sql", "utf8");
  const panel = readFileSync("src/components/equipe/EmployeeDocumentsPanel.tsx", "utf8");
  test("banco: RLS, sem DELETE, histórico pela ficha, um em vigor por tipo, auditoria", () => {
    expect(sql).toContain("ENABLE ROW LEVEL SECURITY");
    expect(sql).not.toMatch(/FOR DELETE/);
    expect(sql).toContain("CREATE TRIGGER trg_profiles_documents_history");
    expect(sql).toContain("employee_documents_one_active");
    expect(sql).toContain("INSERT INTO public.activity_events");
    expect(sql).toContain("RAISE EXCEPTION 'document_cancelled'");
  });
  test("ecrã: Limosa e outro documento só para gestão; cancelar pede motivo; nada se apaga", () => {
    expect(panel).toContain('data-testid="doc-add-limosa"');
    expect(panel).toContain('data-testid="doc-add-other"');
    expect(panel).toContain("Escreva o motivo do cancelamento.");
    expect(panel).not.toMatch(/\.delete\(/);
    expect(panel).toMatch(/\{canEdit && \(/);
  });
});
