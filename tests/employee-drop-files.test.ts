import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { guessCategoryFromName } from "../src/lib/documents/document-check";

describe("02/12/2026 — arrastar documentos para a ficha do funcionário", () => {
  test("recibos são reconhecidos pelo nome (pt/nl/fr/en)", () => {
    for (const n of ["Recibo_novembro_2026.pdf", "recibo de vencimento.pdf", "loonbrief 11-2026.pdf", "fiche de paie.pdf", "payslip_nov.pdf"])
      expect(guessCategoryFromName(n)).toBe("payslip");
    expect(guessCategoryFromName("Contrato de trabalho.pdf")).toBe("work_contract");
    expect(guessCategoryFromName("titulo_residencia.jpg")).toBe("tr");
  });

  const editor = readFileSync("src/components/equipe/EmployeeEditor.tsx", "utf8");
  const queue = readFileSync("src/components/equipe/AttachmentUploadQueue.tsx", "utf8");
  const upload = readFileSync("src/lib/payslip-upload.ts", "utf8");

  test("largar em qualquer parte da ficha abre Anexos com os arquivos", () => {
    expect(editor).toContain('data-testid="employee-editor-dropzone"');
    expect(editor).toMatch(/setDroppedFiles\(\{ files: Array\.from\(e\.dataTransfer\.files\), nonce: Date\.now\(\) \}\);\s*setTab\("anx"\);/);
    expect(queue).toContain('data-testid="attachments-dropzone"');
    // o mesmo lote não entra duas vezes quando o separador volta a montar
    expect(queue).toContain("consumedNonce.current === incoming.nonce");
  });

  test("recibo vai para RH → Recibos pelo mesmo caminho do módulo", () => {
    expect(queue).toContain('<SelectItem value={PAYSLIP_CATEGORY}>');
    expect(queue).toContain("uploadPayslipForEmployee(it.file");
    expect(queue).toContain("Indique o mês e o ano do recibo.");
    expect(upload).toContain("/unassigned/");
    expect(upload).toContain('rpc("payslip_assign", { _id: id, _user_id: opts.userId })');
    expect(upload).toContain('from("payslips")');
  });
});
