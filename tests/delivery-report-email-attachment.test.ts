import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

describe("Relatório de entrega — PDF em anexo no e-mail (16/12/2026)", () => {
  const route = read("../src/routes/api/email/delivery-report.ts");
  test("rota valida o utilizador, lê com RLS e só envia a quem submeteu", () => {
    expect(route).toContain("admin.auth.getUser(token)");
    expect(route).toContain("global: { headers: { Authorization: `Bearer ${token}` } }");
    expect(route).toContain('report.status !== "enviado" || !report.pdf_path');
    expect(route).toContain("report.submitted_by !== user.id");
    expect(route).toContain("sendTemplateEmail(\"delivery_report\", user.email");
  });
  test("o PDF vai em anexo e o envio fica registado", () => {
    expect(route).toContain('attachments: [{ filename: fileName, content: pdf.data, content_type: "application/pdf" }]');
    expect(route).toContain('await logSend("sent")');
    const sender = read("../src/lib/email-templates/send-email.ts");
    expect(sender).toContain("attachments: options.attachments");
    const pkg = JSON.parse(read("../package.json"));
    expect(pkg.dependencies["@lovable.dev/email-js"]).toBe("0.20.0");
  });
  test("o cliente chama a rota nova e o e-mail diz que o PDF segue em anexo", () => {
    const api = read("../src/lib/tasks/delivery-report-api.ts");
    expect(api).toContain('fetch("/api/email/delivery-report"');
    const tpl = read("../src/lib/email-templates/delivery-report.tsx");
    expect(tpl).toContain("attached: 'O PDF do relatório segue em anexo.'");
    expect(read("../src/routeTree.gen.ts")).toContain("'/api/email/delivery-report'");
  });
});
