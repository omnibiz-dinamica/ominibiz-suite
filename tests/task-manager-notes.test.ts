import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { canEditTaskNote, noteErrorMessage, validateTaskNote } from "../src/lib/tasks/manager-notes";

describe("SUP-350 — notas da gestão nas tarefas", () => {
  test("validação", () => {
    expect(validateTaskNote("   ")).toBe("Escreva a nota.");
    expect(validateTaskNote("x".repeat(2001))).toContain("2000");
    expect(validateTaskNote("Perguntei ao Luc")).toBeNull();
  });

  test("editar/apagar: quem escreveu, o owner ou o Super Admin", () => {
    const n = { created_by: "marco" };
    expect(canEditTaskNote(n, { userId: "marco" })).toBe(true);
    expect(canEditTaskNote(n, { userId: "sara" })).toBe(false);
    expect(canEditTaskNote(n, { userId: "sara", isOwner: true })).toBe(true);
    expect(canEditTaskNote(n, { userId: "eduardo", isSuperAdmin: true })).toBe(true);
    expect(canEditTaskNote(n, { userId: null })).toBe(false);
  });

  test("erros do banco legíveis", () => {
    expect(noteErrorMessage('new row violates row-level security policy for table "task_manager_notes"')).toContain("Só a gestão");
    expect(noteErrorMessage('relation "task_manager_notes" does not exist')).toContain("ainda não estão ativas");
  });

  test("SQL: só a gestão lê (o funcionário não), empresa vem da tarefa, guardas PARAR", () => {
    const sql = readFileSync("docs/sql/notas_gestao_tarefas_20261210_aplicar.sql", "utf8");
    expect(sql).toContain("PARAR: public.task_manager_notes já existe");
    expect(sql).toMatch(/FOR SELECT TO authenticated\s+USING \(public\.is_company_manager\(auth\.uid\(\), company_id\) OR public\.is_super_admin\(auth\.uid\(\)\)\)/);
    expect(sql).toContain("NEW.company_id := v_company;");
    expect(sql).not.toMatch(/assigned_to\s*=\s*auth\.uid\(\)/);
  });

  test("ecrã: painel no formulário de edição e ícone no calendário", () => {
    const form = readFileSync("src/components/tasks/page/task-form.tsx", "utf8");
    expect(form).toContain("<TaskManagerNotes taskId={initial.id} companyId={companyId} />");
    const cal = readFileSync("src/components/tasks/page/calendar.tsx", "utf8");
    expect(cal).toContain("<ManagerNoteBadge taskId={task.id} />");
    expect(cal).toContain("<ManagerNoteIcon taskId={task.id} />");
  });
});
