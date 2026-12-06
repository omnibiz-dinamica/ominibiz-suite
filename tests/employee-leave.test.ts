import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  isEmployeeActive,
  isExplicitlyInactive,
  isOnLeave,
  leaveBadgeLabel,
  leaveConflict,
  leaveErrorMessage,
  leaveTypeLabel,
  validateLeave,
} from "../src/lib/employee-status";

const TODAY = "2026-12-06";
const ana = { is_active: true, status: "licenca", leave_type: "maternidade", leave_start: "2026-11-01", leave_until: "2027-03-16" };

describe("SUP-353 — estado Em licença", () => {
  test("em licença continua ativo (acesso, recibos, seletores) e não vai para a Lista Inativa", () => {
    expect(isEmployeeActive(ana, TODAY)).toBe(true);
    expect(isExplicitlyInactive(ana)).toBe(false);
  });

  test("em licença num dia: respeita início e último dia; sem fim = em aberto", () => {
    expect(isOnLeave(ana, "2026-10-31")).toBe(false);
    expect(isOnLeave(ana, "2026-11-01")).toBe(true);
    expect(isOnLeave(ana, "2027-03-16")).toBe(true);
    expect(isOnLeave(ana, "2027-03-17")).toBe(false);
    expect(isOnLeave({ ...ana, leave_until: null }, "2030-01-01")).toBe(true);
    expect(isOnLeave({ ...ana, status: "ativo" }, TODAY)).toBe(false);
  });

  test("etiqueta da lista", () => {
    expect(leaveBadgeLabel(ana, TODAY)).toBe("Em licença até 16/03/2027");
    expect(leaveBadgeLabel({ ...ana, leave_until: null }, TODAY)).toBe("Em licença");
    expect(leaveBadgeLabel({ ...ana, leave_start: "2027-01-10" }, TODAY)).toBe("Licença a partir de 10/01/2027");
    expect(leaveBadgeLabel({ status: "ativo" }, TODAY)).toBeNull();
    expect(leaveTypeLabel("baixa")).toBe("Baixa");
    expect(leaveTypeLabel("xyz")).toBe("Licença");
  });

  test("conflito com tarefas: intervalo e datas personalizadas", () => {
    expect(leaveConflict(ana, "2027-03-10", "2027-04-30")).toEqual({ from: "2027-03-10", to: "2027-03-16" });
    expect(leaveConflict(ana, "2027-03-17", "2027-04-30")).toBeNull();
    expect(leaveConflict(ana, "2026-10-01", "2026-12-31", ["2026-10-15", "2026-11-05", "2026-12-24"])).toEqual({
      from: "2026-11-05",
      to: "2026-12-24",
    });
    expect(leaveConflict(ana, "2026-10-01", "2026-12-31", ["2026-10-15"])).toBeNull();
    expect(leaveConflict({ ...ana, leave_until: null }, "2028-01-01", "2028-01-31")).toEqual({
      from: "2028-01-01",
      to: "2028-01-31",
    });
    expect(leaveConflict({ status: "ativo" }, "2026-01-01", "2026-12-31")).toBeNull();
  });

  test("validação e mensagens", () => {
    expect(validateLeave({})).toEqual(["Escolha o tipo de licença.", "Indique a data de início da licença."]);
    expect(validateLeave({ leave_type: "baixa", leave_start: "2026-12-10", leave_until: "2026-12-01" })).toEqual([
      "A data de fim da licença não pode ser antes do início.",
    ]);
    expect(validateLeave({ leave_type: "baixa", leave_start: "2026-12-10" })).toEqual([]);
    expect(leaveErrorMessage("ERROR: leave_not_allowed")).toContain("Só a gestão");
    expect(leaveErrorMessage('violates check constraint "profiles_status_check"')).toContain("ainda não está ativo");
  });

  test("ficha: só oferece 'Em licença' com o banco pronto e em licença não desliga is_active", () => {
    const src = readFileSync("src/components/equipe/EmployeeEditor.tsx", "utf8");
    expect(src).toContain('hasOwnProperty.call(profile, "leave_type")');
    expect(src).toContain('is_active: status !== "inativo"');
  });

  test("nova tarefa pede confirmação quando o colaborador está de licença", () => {
    const src = readFileSync("src/components/tasks/page/task-form.tsx", "utf8");
    expect(src).toContain("leaveConflict(p, rangeStart, rangeEnd, customDays)");
    expect(src).toContain("Em licença no período");
  });
});

describe("SUP-353 — SQL", () => {
  const sql = readFileSync("docs/sql/estado_licenca_20261206_aplicar.sql", "utf8");
  const undo = readFileSync("docs/sql/estado_licenca_20261206_desfazer.sql", "utf8");

  test("guardas PARAR e cópia da regra antiga", () => {
    expect(sql).toContain("PARAR: este script já foi aplicado");
    expect(sql).toContain("_omnibiz_constraint_backup");
    expect(sql).toContain("status IN ('ativo', 'inativo', 'licenca')");
  });

  test("segurança no banco: só a gestão põe/tira de licença", () => {
    expect(sql).toContain("RAISE EXCEPTION 'leave_not_allowed'");
    expect(sql).toMatch(/is_company_manager\(v_uid, ur\.company_id\)/);
  });

  test("ausência automática não marca quem está de licença; a manual continua", () => {
    expect(sql).toContain("NEW.absence_source = 'automatica'");
    expect(sql).toContain("RETURN NULL;  -- deixa a tarefa como estava");
  });

  test("não mexe na geração de recorrências", () => {
    expect(sql).not.toMatch(/recurrence_materialize/);
  });

  test("desfazer devolve quem está de licença a ativo e repõe a regra", () => {
    expect(undo).toContain("UPDATE public.profiles SET status = 'ativo', is_active = true WHERE status = 'licenca'");
    expect(undo).toContain("EXECUTE format('ALTER TABLE public.profiles ADD CONSTRAINT %I %s'");
  });
});
