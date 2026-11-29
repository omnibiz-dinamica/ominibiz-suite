import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const sql = readFileSync("docs/sql/suporte_apagar_anexo_20261129_aplicar.sql", "utf8");
const page = readFileSync("src/routes/app.suporte.$id.tsx", "utf8");
const lib = readFileSync("src/lib/support/tickets.ts", "utf8");
const constants = readFileSync("src/lib/support/constants.ts", "utf8");

describe("ticket 345 — apagar anexo do ticket", () => {
  test("backend: só quem enviou ou o Super Admin, com registo na timeline", () => {
    expect(sql).toContain("SECURITY DEFINER");
    expect(sql).toMatch(/att\.uploaded_by = auth\.uid\(\) OR public\.is_super_admin\(auth\.uid\(\)\)/);
    expect(sql).toContain("'attachment_deleted'");
    expect(sql).toMatch(/REVOKE ALL ON FUNCTION public\.support_delete_attachment\(uuid\) FROM public, anon/);
    expect(sql).toMatch(/owner_id = auth\.uid\(\)::text/);
  });
  test("frontend: botão só para quem pode, com confirmação", () => {
    expect(page).toContain('data-testid="support-attachment-delete"');
    expect(page).toMatch(/canDeleteAttachment = \(a: AttachmentRow\) => isSuperAdmin \|\| \(!!user\?\.id && a\.uploaded_by === user\.id\)/);
    expect(page).toContain('data-testid="support-attachment-delete-confirm"');
    expect(page).toContain("uploaded_by, storage_path");
    expect(lib).toContain('rpc("support_delete_attachment"');
    expect(constants).toContain('attachment_deleted: "Anexo removido"');
  });
});
