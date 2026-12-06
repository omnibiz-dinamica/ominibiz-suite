export type EmployeeStatusFields = {
  is_active?: boolean | null;
  status?: string | null;
  termination_date?: string | null;
};

/** Espelha a regra canónica de public.company_active_member_options. */
export function isEmployeeActive(
  employee: EmployeeStatusFields | null | undefined,
  today = new Date().toISOString().slice(0, 10),
): boolean {
  if (!employee) return false;
  if (employee.is_active === false) return false;
  if (employee.status?.trim().toLocaleLowerCase("pt-BR") === "inativo") return false;
  return !employee.termination_date || employee.termination_date > today;
}
/* ------------------------------------------------------------------ */
/* SUP-308 (18/11/2026) — saída do funcionário                        */
/* ------------------------------------------------------------------ */

/** Desativado à mão (Equipe) ou pela tarefa diária após o período de saída. */
export function isExplicitlyInactive(employee: EmployeeStatusFields | null | undefined): boolean {
  if (!employee) return true;
  if (employee.is_active === false) return true;
  return employee.status?.trim().toLocaleLowerCase("pt-BR") === "inativo";
}

export type EmployeeExitState = "ativo" | "sai_em" | "em_saida" | "inativo";

/**
 * ativo · sai_em (rescisão marcada no futuro) · em_saida (já saiu, ainda
 * visível para o fecho de contas) · inativo.
 */
export function employeeExitState(
  employee: EmployeeStatusFields | null | undefined,
  today = new Date().toISOString().slice(0, 10),
): EmployeeExitState {
  if (isExplicitlyInactive(employee)) return "inativo";
  const t = employee?.termination_date ?? null;
  if (!t) return "ativo";
  return t > today ? "sai_em" : "em_saida";
}

/** Último dia em que fica visível (data de saída + dias da empresa). */
export function exitVisibleUntil(terminationDate: string, graceDays: number): string {
  const d = new Date(`${terminationDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + Math.max(0, Math.round(graceDays)));
  return d.toISOString().slice(0, 10);
}

export const DEFAULT_TERMINATION_GRACE_DAYS = 45;

const br = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

/** Texto curto da etiqueta, ou null quando não há saída marcada. */
export function exitBadgeLabel(
  employee: EmployeeStatusFields | null | undefined,
  graceDays = DEFAULT_TERMINATION_GRACE_DAYS,
  today = new Date().toISOString().slice(0, 10),
): string | null {
  const state = employeeExitState(employee, today);
  const t = employee?.termination_date;
  if (!t) return null;
  if (state === "sai_em") return `Sai em ${br(t)}`;
  if (state === "em_saida") return `Em saída · visível até ${br(exitVisibleUntil(t, graceDays))}`;
  return null;
}

/** Dias da empresa (company_hr_settings.termination_grace_days); 45 se não houver. */
export async function fetchTerminationGraceDays(companyId: string): Promise<number> {
  const { supabase } = await import("@/integrations/supabase/client");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase.from("company_hr_settings") as any)
    .select("*")
    .eq("company_id", companyId)
    .maybeSingle();
  if (error) return DEFAULT_TERMINATION_GRACE_DAYS;
  const v = Number((data as { termination_grace_days?: number } | null)?.termination_grace_days);
  return Number.isFinite(v) && v >= 0 ? v : DEFAULT_TERMINATION_GRACE_DAYS;
}

/* ------------------------------------------------------------------ */
/* SUP-2026-000353 (06/12/2026) — estado "Em licença"                  */
/* Regras no banco: docs/sql/estado_licenca_20261206_aplicar.sql       */
/* Em licença o colaborador continua ativo (acesso, recibos, folhas).  */
/* ------------------------------------------------------------------ */

export const LEAVE_TYPES = [
  { value: "maternidade", label: "Licença de maternidade" },
  { value: "paternidade", label: "Licença de paternidade" },
  { value: "parental", label: "Licença parental" },
  { value: "baixa", label: "Baixa" },
  { value: "acidente_trabalho", label: "Acidente de trabalho" },
  { value: "sem_vencimento", label: "Licença sem vencimento" },
  { value: "outra", label: "Outra licença" },
] as const;

export type LeaveFields = EmployeeStatusFields & {
  leave_type?: string | null;
  leave_start?: string | null;
  leave_until?: string | null;
  leave_note?: string | null;
};

export function leaveTypeLabel(type: string | null | undefined): string {
  return LEAVE_TYPES.find((t) => t.value === type)?.label ?? "Licença";
}

/** Em licença num dia (por omissão, hoje). Sem data de fim = licença em aberto. */
export function isOnLeave(
  employee: LeaveFields | null | undefined,
  day = new Date().toLocaleDateString("sv-SE"),
): boolean {
  if (!employee || employee.status?.trim().toLocaleLowerCase("pt-BR") !== "licenca") return false;
  if (employee.leave_start && day < employee.leave_start) return false;
  return !employee.leave_until || day <= employee.leave_until;
}

/** Etiqueta da lista: "Em licença até 16/03/2027" (ou "Licença a partir de …"). */
export function leaveBadgeLabel(
  employee: LeaveFields | null | undefined,
  today = new Date().toLocaleDateString("sv-SE"),
): string | null {
  if (!employee || employee.status?.trim().toLocaleLowerCase("pt-BR") !== "licenca") return null;
  if (employee.leave_start && today < employee.leave_start)
    return `Licença a partir de ${br(employee.leave_start)}`;
  return employee.leave_until ? `Em licença até ${br(employee.leave_until)}` : "Em licença";
}

/**
 * Dias de [start, end] (ou só os dias escolhidos, nas datas personalizadas)
 * em que o colaborador está de licença. Devolve o primeiro e o último dia em conflito.
 */
export function leaveConflict(
  employee: LeaveFields | null | undefined,
  rangeStart: string,
  rangeEnd: string,
  customDays?: string[] | null,
): { from: string; to: string } | null {
  if (
    !employee ||
    employee.status?.trim().toLocaleLowerCase("pt-BR") !== "licenca" ||
    !employee.leave_start
  )
    return null;
  const ls = employee.leave_start;
  const le = employee.leave_until ?? "9999-12-31";
  if (customDays && customDays.length > 0) {
    const hit = customDays.filter((d) => d >= ls && d <= le).sort();
    return hit.length ? { from: hit[0], to: hit[hit.length - 1] } : null;
  }
  const from = rangeStart > ls ? rangeStart : ls;
  const to = rangeEnd < le ? rangeEnd : le;
  return from <= to ? { from, to } : null;
}

export function validateLeave(input: {
  leave_type?: string;
  leave_start?: string;
  leave_until?: string;
}): string[] {
  const errors: string[] = [];
  if (!input.leave_type) errors.push("Escolha o tipo de licença.");
  if (!input.leave_start) errors.push("Indique a data de início da licença.");
  if (input.leave_start && input.leave_until && input.leave_until < input.leave_start)
    errors.push("A data de fim da licença não pode ser antes do início.");
  return errors;
}

export function leaveErrorMessage(raw: string): string {
  if (raw.includes("leave_not_allowed"))
    return "Só a gestão pode pôr ou tirar um colaborador de licença.";
  if (raw.includes("profiles_leave_required_check"))
    return "Indique o tipo e a data de início da licença.";
  if (raw.includes("profiles_leave_dates_check"))
    return "A data de fim da licença não pode ser antes do início.";
  if (raw.includes("profiles_status_check"))
    return 'O estado "Em licença" ainda não está ativo neste sistema.';
  return raw;
}
