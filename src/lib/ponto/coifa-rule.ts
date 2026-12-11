/**
 * 11/12/2026 (Marco, V-clean): na conferência, tarefa de cliente Coifa com
 * 4 h ou mais de ponto fica "ok" sem validar (regra no banco:
 * docs/sql/coifa_4h_20261211_aplicar.sql). Aqui só serve para o rótulo.
 */
export const COIFA_AUTO_OK_MINUTES = 240;

export function isCoifaAutoOk(
  row: { status?: string | null; client_name?: string | null; planned_minutes?: number | null; real_minutes?: number | null },
): boolean {
  return (
    row.status === "ok" &&
    /coifa/i.test(row.client_name ?? "") &&
    row.planned_minutes == null &&
    (row.real_minutes ?? 0) >= COIFA_AUTO_OK_MINUTES
  );
}

