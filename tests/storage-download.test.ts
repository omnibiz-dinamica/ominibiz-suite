import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { downloadFileName } from "../src/lib/download-name";

describe("Perfil · baixar documentos direto no formato guardado", () => {
  test("nome do ficheiro usa o nome do documento e a extensão guardada", () => {
    expect(downloadFileName("co/u/123-contrato.pdf", "Contrato de trabalho.pdf")).toBe("Contrato de trabalho.pdf");
    expect(downloadFileName("co/u/abc.docx", "Regulamento")).toBe("Regulamento.docx");
    expect(downloadFileName("co/u/sig.pdf", "Contrato.pdf", " - assinado")).toBe("Contrato - assinado.pdf");
    expect(downloadFileName("co/u/foto.JPG", null)).toBe("foto.jpg");
    expect(downloadFileName("co/u/s.pdf", "Contrato.pdf - assinado")).toBe("Contrato - assinado.pdf");
    expect(downloadFileName("co/u/x.pdf", 'a/b:c*?"<>|')).toBe("a_b_c_.pdf");
  });

  test("o botão Baixar já não abre nova janela; pede download ao Storage", () => {
    const card = readFileSync(new URL("../src/components/perfil/MyDocumentsCard.tsx", import.meta.url), "utf8");
    expect(card).not.toContain("window.open");
    expect(card).toContain('downloadFromStorage("employee-docs"');
    for (const f of ["../src/routes/app.meus-recibos.tsx", "../src/routes/app.rh.recibos.tsx"]) {
      const page = readFileSync(new URL(f, import.meta.url), "utf8");
      expect(page).toContain('downloadFromStorage("payslips"');
      expect(page).not.toContain('window.open(data.signedUrl, "_blank")');
    }
    const lib = readFileSync(new URL("../src/lib/storage-download.ts", import.meta.url), "utf8");
    expect(lib).toContain("supabase.storage.from(bucket).download(path)");
    expect(lib).toContain("URL.createObjectURL(data)");
    expect(lib).toContain("createSignedUrl(path, 120, { download: fileName })");
  });
});
