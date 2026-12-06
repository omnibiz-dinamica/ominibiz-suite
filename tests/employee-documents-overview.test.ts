import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  activeDocValidity,
  buildDocumentsOverview,
  type OverviewDoc,
} from "../src/lib/employee-documents-overview";
import { EMPTY_FILTERS, selectForExtraction } from "../src/lib/document-extraction";

const TODAY = "2026-12-06";
const people = [
  { id: "ana", name: "Ana" },
  { id: "bruno", name: "Bruno" },
  { id: "carla", name: "Carla" },
];
let n = 0;
const doc = (p: Partial<OverviewDoc>): OverviewDoc => ({
  id: `d${++n}`,
  profile_id: "ana",
  doc_type: "a1",
  doc_label: null,
  number: "X",
  valid_from: null,
  valid_until: "2027-06-01",
  status: "ativo",
  ...p,
});
const docs = [
  doc({ profile_id: "ana", doc_type: "a1", valid_until: "2027-06-01" }),
  doc({ profile_id: "bruno", doc_type: "a1", valid_until: "2026-11-30" }),
  doc({ profile_id: "bruno", doc_type: "a1", valid_until: "2025-11-30", status: "substituido" }),
  doc({
    profile_id: "ana",
    doc_type: "limosa",
    valid_from: "2026-10-01",
    valid_until: "2026-12-20",
  }),
  doc({ profile_id: "carla", doc_type: "tr", valid_until: "2028-01-01" }),
  doc({ profile_id: "outra-empresa", doc_type: "a1" }),
];

describe("SUP-354 — separador Documentos na lista de Usuários", () => {
  test("ver de todos a validade do A1, com estado", () => {
    const rows = buildDocumentsOverview(
      people,
      docs,
      { type: "a1", state: "all", includeHistory: false },
      TODAY,
    );
    expect(rows.map((r) => [r.name, r.doc?.valid_until, r.state])).toEqual([
      ["Ana", "2027-06-01", "valido"],
      ["Bruno", "2026-11-30", "caducado"],
    ]);
  });

  test("só válidos / caducados / a caducar; histórico só quando pedido", () => {
    const opt = (state: "valid" | "expired" | "expiring", includeHistory = false) =>
      buildDocumentsOverview(people, docs, { type: "a1", state, includeHistory }, TODAY).map(
        (r) => r.name,
      );
    expect(opt("valid")).toEqual(["Ana"]);
    expect(opt("expired")).toEqual(["Bruno"]);
    expect(
      buildDocumentsOverview(
        people,
        docs,
        { type: "limosa", state: "expiring", includeHistory: false },
        TODAY,
      ).map((r) => r.name),
    ).toEqual(["Ana"]);
    expect(
      buildDocumentsOverview(
        people,
        docs,
        { type: "a1", state: "all", includeHistory: true },
        TODAY,
      ),
    ).toHaveLength(3);
  });

  test("quem não tem o documento; CC/TR juntos; outras empresas ficam de fora", () => {
    expect(
      buildDocumentsOverview(
        people,
        docs,
        { type: "a1", state: "missing", includeHistory: false },
        TODAY,
      ).map((r) => r.name),
    ).toEqual(["Carla"]);
    expect(
      buildDocumentsOverview(
        people,
        docs,
        { type: "main", state: "all", includeHistory: false },
        TODAY,
      ).map((r) => r.label),
    ).toEqual(["Título de Residência"]);
    expect(
      buildDocumentsOverview(
        people,
        docs,
        { type: "all", state: "all", includeHistory: false },
        TODAY,
      ),
    ).toHaveLength(4);
  });

  test("extrair documentos: só A1 válidos (sem os caducados)", () => {
    expect(activeDocValidity(docs, "ana", "a1", TODAY)).toBe("valid");
    expect(activeDocValidity(docs, "bruno", "a1", TODAY)).toBe("expired");
    expect(activeDocValidity(docs, "carla", "a1", TODAY)).toBe("none");
    const att = (id: string, profile_id: string, category: string) =>
      ({
        id,
        profile_id,
        category,
        file_name: `${id}.pdf`,
        storage_path: `c/${profile_id}/${id}.pdf`,
        uploaded_at: "2026-01-01",
      }) as never;
    const sources = {
      profiles: people.map((p) => ({ id: p.id, full_name: p.name })),
      attachments: [
        att("a", "ana", "a1"),
        att("b", "bruno", "a1"),
        att("c", "carla", "work_contract"),
      ],
      docs,
    };
    const pick = (validity: "all" | "valid" | "expired") =>
      selectForExtraction(sources, { ...EMPTY_FILTERS, validity }, TODAY).entries.map(
        (e) => e.employee,
      );
    expect(pick("valid")).toEqual(["Ana"]);
    expect(pick("expired")).toEqual(["Bruno"]);
    expect(pick("all")).toEqual(["Ana", "Bruno", "Carla"]);
  });

  test("Equipe: separador Documentos, seleção e exportar selecionados só com Excel", () => {
    const src = readFileSync("src/routes/app.equipe.tsx", "utf8");
    expect(src).toContain('data-testid="users-view-documents"');
    expect(src).toContain('data-testid="export-selected"');
    expect(src).toContain("profileIds: [...selectedIds]");
    expect(src).toContain("withAttachments: false");
    const exp = readFileSync("src/lib/employee-export.ts", "utf8");
    expect(exp).toContain("profiles = profiles.filter((p) => only.has(String(p.id)));");
  });
});
