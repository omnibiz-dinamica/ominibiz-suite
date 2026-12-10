import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  isPunchPeriodClosed,
  moveTargetProblem,
  punchMonths,
  punchReasonError,
  sortByProximity,
} from "../src/lib/punch/correction";

const entry = {
  user_id: "u1",
  task_id: "t-old",
  ended_at: "2026-12-08T10:00:00Z",
  voided_at: null,
  entry_kind: "work",
};
const task = (over: Partial<{ id: string; status: string; assigned_to: string | null; deleted_at: string | null; hasPunch: boolean }>) => ({
  id: "t-new",
  status: "pendente",
  assigned_to: "u1",
  deleted_at: null,
  hasPunch: false,
  ...over,
});

describe("Corrigir ponto batido errado — regras do ecrã (iguais às do banco)", () => {
  test("motivo com pelo menos 5 caracteres", () => {
    expect(punchReasonError("abc")).not.toBeNull();
    expect(punchReasonError("   abcd  ")).not.toBeNull();
    expect(punchReasonError("Tarefa errada")).toBeNull();
  });

  test("folha fechada bloqueia; assinada e em aberto não", () => {
    const at = "2026-12-08T08:00:00Z";
    expect(isPunchPeriodClosed(at, [{ period_year: 2026, period_month: 12, status: "fechado_gestor" }])).toBe(true);
    expect(isPunchPeriodClosed(at, [{ period_year: 2026, period_month: 12, status: "disponivel_contabilidade" }])).toBe(true);
    expect(isPunchPeriodClosed(at, [{ period_year: 2026, period_month: 12, status: "assinado_funcionario" }])).toBe(false);
    expect(isPunchPeriodClosed(at, [{ period_year: 2026, period_month: 11, status: "fechado_gestor" }])).toBe(false);
  });

  test("perto da meia-noite do fim do mês conta os dois meses (como o banco)", () => {
    expect(punchMonths("2026-11-30T23:30:00Z")).toEqual([
      { year: 2026, month: 11 },
      { year: 2026, month: 12 },
    ]);
    expect(punchMonths("2026-12-15T12:00:00Z")).toEqual([{ year: 2026, month: 12 }]);
    expect(isPunchPeriodClosed("2026-11-30T23:30:00Z", [{ period_year: 2026, period_month: 11, status: "fechado_gestor" }])).toBe(true);
  });

  test("tarefas para onde o ponto não pode ir", () => {
    expect(moveTargetProblem(entry, task({}))).toBeNull();
    expect(moveTargetProblem(entry, task({ assigned_to: "u2" }))).toContain("não é deste funcionário");
    expect(moveTargetProblem(entry, task({ status: "cancelado" }))).toContain("cancelada");
    expect(moveTargetProblem(entry, task({ status: "ausente" }))).toContain("falta");
    expect(moveTargetProblem(entry, task({ hasPunch: true }))).toContain("já tem um ponto");
    expect(moveTargetProblem(entry, task({ id: "t-old" }))).toContain("já está nesta tarefa");
    expect(moveTargetProblem({ ...entry, ended_at: null }, task({}))).toContain("aberto");
    expect(moveTargetProblem({ ...entry, voided_at: "2026-12-09T00:00:00Z" }, task({}))).toContain("anulado");
    expect(moveTargetProblem({ ...entry, entry_kind: "paid_leave" }, task({}))).toContain("trabalho");
  });

  test("tarefa mais perto do ponto aparece primeiro", () => {
    const sorted = sortByProximity(
      [
        { id: "longe", scheduled_for: "2026-12-11T08:00:00Z" },
        { id: "perto", scheduled_for: "2026-12-08T09:00:00Z" },
        { id: "recorrente", recurrence_date: "2026-12-09" },
        { id: "sem-data" },
      ],
      "2026-12-08T08:00:00Z",
    );
    expect(sorted.map((t) => t.id)).toEqual(["perto", "recorrente", "longe", "sem-data"]);
  });
});

describe("Corrigir ponto — ligação no ecrã e SQL", () => {
  const page = readFileSync("src/routes/app.ponto_.gestao.tsx", "utf8");
  const dialog = readFileSync("src/components/ponto/PunchCorrectionDialog.tsx", "utf8");
  const apply = readFileSync("docs/sql/corrigir_ponto_20261210_aplicar.sql", "utf8");
  const undo = readFileSync("docs/sql/corrigir_ponto_20261210_desfazer.sql", "utf8");

  test("Pontos da equipa: sem prompt do navegador nem notificação duplicada pelo ecrã", () => {
    expect(page).not.toContain("window.prompt");
    expect(page).not.toContain('from("notifications"');
    expect(page).toContain("Mover para outra tarefa");
    expect(page).toContain("Pontos anulados");
    expect(page).toContain("<PunchCorrectionDialog");
  });

  test("a janela usa as RPCs do banco e bloqueia folha fechada", () => {
    expect(dialog).toContain("punchAdminMoveToTask");
    expect(dialog).toContain("punchAdminRestoreVoid");
    expect(dialog).toContain("punchAdminVoidForRedo");
    expect(dialog).toContain("isPunchPeriodClosed");
  });

  test("SQL: guardas PARAR, trava de folha fechada nas 3 ações, desfazer completo", () => {
    expect(apply).toContain("PARAR");
    expect(apply.match(/punch_period_is_closed\(v_(old|entry)\.company_id/g)?.length).toBe(3);
    expect(apply).toContain("AND user_id <> v_uid");
    expect(apply).toContain("omnibiz.skip_multi_pause");
    expect(undo).toContain("DROP FUNCTION public.punch_admin_move_to_task");
    expect(undo).toContain("DROP FUNCTION public.punch_admin_restore_void");
    expect(undo).toContain("DROP FUNCTION public.punch_period_is_closed");
  });
});
