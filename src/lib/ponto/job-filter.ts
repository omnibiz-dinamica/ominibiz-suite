/* ------------------------------------------------------------------ */
/* 10/12/2026: filtro por Cargo / Função no Resumo para pagamento.     */
/* Mesmo critério da lista de Usuários (campo Cargo / Função da ficha). */
/* ------------------------------------------------------------------ */
export const NO_JOB = "__sem_cargo__";

export function jobKey(value: string | null | undefined): string {
  return (value ?? "").trim().replace(/\s+/g, " ").toLocaleLowerCase("pt-BR");
}

/** Opções do seletor a partir dos cargos dos funcionários do resumo. */
export function jobOptions(
  employeeIds: string[],
  jobs: Map<string, string | null>,
): { options: { key: string; label: string }[]; hasEmpty: boolean } {
  const byKey = new Map<string, string>();
  let hasEmpty = false;
  for (const id of employeeIds) {
    const label = jobs.get(id)?.trim().replace(/\s+/g, " ") ?? "";
    if (!label) hasEmpty = true;
    else if (!byKey.has(jobKey(label))) byKey.set(jobKey(label), label);
  }
  const options = Array.from(byKey, ([key, label]) => ({ key, label })).sort((a, b) =>
    a.label.localeCompare(b.label, "pt-BR"),
  );
  return { options, hasEmpty };
}

/** "all" = todos; NO_JOB = sem cargo preenchido; senão a chave normalizada do cargo. */
export function matchesJob(job: string | null | undefined, filter: string): boolean {
  if (filter === "all") return true;
  if (filter === NO_JOB) return !jobKey(job);
  return jobKey(job) === filter;
}
