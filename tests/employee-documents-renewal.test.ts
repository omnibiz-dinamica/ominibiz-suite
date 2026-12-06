import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  daysUntil,
  documentsToRenewForEmployee,
  expiryLevel,
  expiryText,
  renewalErrorMessage,
  renewalState,
  renewalUploadPath,
  renewsInPanel,
  validateRenewal,
  type EmployeeDocument,
  type RenewalFields,
} from "../src/lib/employee-documents";

const TODAY = "2026-12-06";
const doc = (p: Partial<EmployeeDocument & RenewalFields>): EmployeeDocument & RenewalFields => ({
  id: crypto.randomUUID(),
  doc_type: "tr",
  doc_label: null,
  number: "B1",
  valid_from: null,
  valid_until: "2027-06-01",
  status: "ativo",
  cancelled_at: null,
  cancel_reason: null,
  notes: null,
  source: "ficha",
  created_at: "2026-12-06T10:00:00Z",
  ...p,
});

describe("SUP-355 — documentos a caducar e renovação", () => {
  test("dias até à validade e escalões 30/60/90 iguais à tarefa diária", () => {
    expect(daysUntil("2026-12-06", TODAY)).toBe(0);
    expect(daysUntil("2027-01-05", TODAY)).toBe(30);
    expect(daysUntil("2026-12-01", TODAY)).toBe(-5);
    expect(daysUntil(null, TODAY)).toBeNull();
    expect(expiryLevel(0)).toBe(30);
    expect(expiryLevel(30)).toBe(30);
    expect(expiryLevel(31)).toBe(60);
    expect(expiryLevel(60)).toBe(60);
    expect(expiryLevel(90)).toBe(90);
    expect(expiryLevel(91)).toBeNull();
    expect(expiryLevel(-1)).toBe("caducado");
    expect(expiryText(0)).toBe("caduca hoje");
    expect(expiryText(1)).toBe("caduca amanhã");
    expect(expiryText(12)).toBe("caduca em 12 dias");
    expect(expiryText(-3)).toBe("caducou há 3 dias");
  });

  test("dias até à validade não falham com a mudança de hora (março)", () => {
    expect(daysUntil("2027-03-29", "2027-03-27")).toBe(2);
  });

  test("estado da renovação: enviado prevalece sobre pedido; só documentos em vigor", () => {
    expect(renewalState(doc({}))).toBeNull();
    expect(renewalState(doc({ renewal_requested_at: "2026-12-01" }))).toBe("pedido");
    expect(
      renewalState(
        doc({ renewal_requested_at: "2026-12-01", submitted_at: "2026-12-03T10:00:00Z" }),
      ),
    ).toBe("enviado");
    expect(
      renewalState(doc({ status: "substituido", renewal_requested_at: "2026-12-01" })),
    ).toBeNull();
  });

  test("no Perfil: pedidos da gestão e documentos a ≤30 dias ou caducados, por ordem de validade", () => {
    const list = documentsToRenewForEmployee(
      [
        doc({ id: "longe", valid_until: "2027-06-01" }),
        doc({ id: "pedido", valid_until: "2027-06-01", renewal_requested_at: "2026-12-05" }),
        doc({ id: "30d", valid_until: "2027-01-05" }),
        doc({ id: "31d", valid_until: "2027-01-06" }),
        doc({ id: "caducado", valid_until: "2026-11-30" }),
        doc({ id: "substituido", valid_until: "2026-12-10", status: "substituido" }),
        doc({ id: "sem_validade", valid_until: null }),
      ],
      TODAY,
    ).map((d) => d.id);
    expect(list).toEqual(["caducado", "30d", "pedido"]);
  });

  test("renovar Limosa/outro: nova data obrigatória, posterior à atual; Limosa precisa de início", () => {
    const limosa = { doc_type: "limosa" as const, valid_until: "2026-12-20" };
    expect(validateRenewal(limosa, { valid_until: "2027-06-01" })).toContain(
      "A Limosa precisa da data de início.",
    );
    expect(
      validateRenewal(limosa, { valid_from: "2026-12-21", valid_until: "2026-12-20" }),
    ).toEqual([
      "A data de fim não pode ser antes do início.",
      "A nova validade tem de ser depois da atual.",
    ]);
    expect(
      validateRenewal(limosa, { valid_from: "2026-12-21", valid_until: "2027-06-01" }),
    ).toEqual([]);
    expect(validateRenewal({ doc_type: "other", valid_until: null }, {})).toEqual([
      "Indique a nova data de fim.",
    ]);
    expect(renewsInPanel("limosa")).toBe(true);
    expect(renewsInPanel("other")).toBe(true);
    expect(renewsInPanel("tr")).toBe(false);
    expect(renewsInPanel("a1")).toBe(false);
  });

  test("mensagens de erro do banco ficam legíveis", () => {
    expect(renewalErrorMessage("ERROR: not_allowed")).toBe("Só a gestão pode fazer isto.");
    expect(renewalErrorMessage("renew_in_profile")).toContain("campos da ficha");
    expect(
      renewalErrorMessage(
        "Could not find the function public.employee_document_submit in the schema cache",
      ),
    ).toBe("A renovação de documentos ainda não está ativa neste sistema.");
    expect(renewalErrorMessage("outra coisa")).toBe("outra coisa");
  });

  test("o ficheiro do colaborador vai para a pasta dele na empresa do documento", () => {
    const p = renewalUploadPath("c1", "u1", "Título Residência (frente).pdf", 123);
    expect(p).toBe("c1/u1/123-renovacao-T_tulo_Resid_ncia_frente_.pdf");
    expect(p.split("/").slice(0, 2)).toEqual(["c1", "u1"]);
  });
});

describe("SUP-355 — SQL", () => {
  const sql = readFileSync("docs/sql/documentos_caducar_20261206_aplicar.sql", "utf8");
  const undo = readFileSync("docs/sql/documentos_caducar_20261206_desfazer.sql", "utf8");

  test("tem guardas PARAR, cópia das funções e é idempotente nos avisos", () => {
    expect(sql).toContain("PARAR: este script já foi aplicado");
    expect(sql).toContain("_omnibiz_fn_backup");
    expect(sql).toContain(
      "ON CONFLICT (profile_id, doc_type, expires_at, threshold_days) DO NOTHING",
    );
    expect(sql).toContain("CONTINUE WHEN v_inserted IS NULL");
  });

  test("as funções verificam a empresa/o próprio no banco (não só no ecrã)", () => {
    expect(sql).toMatch(
      /employee_document_request_renewal[\s\S]*is_company_manager\(auth\.uid\(\), d\.company_id\)/,
    );
    expect(sql).toMatch(
      /employee_document_renew\([\s\S]*is_company_manager\(auth\.uid\(\), d\.company_id\)/,
    );
    expect(sql).toMatch(/employee_document_submit[\s\S]*d\.profile_id <> auth\.uid\(\)/);
    expect(sql).toContain("split_part(_storage_path, '/', 2) <> auth.uid()::text");
  });

  test("ignora inativos e não muda o horário do cron", () => {
    expect(sql).toContain("lower(COALESCE(p.status, 'ativo')) <> 'inativo'");
    expect(sql).not.toMatch(/cron\.schedule|cron\.unschedule/);
  });

  test("o desfazer repõe as 3 funções e apaga as colunas novas", () => {
    expect(undo).toContain("<> 3 THEN");
    expect(undo).toContain("EXECUTE b.def");
    expect(undo).toContain("DROP COLUMN IF EXISTS renewal_requested_at");
  });
});
