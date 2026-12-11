/**
 * 11/12/2026 (Marco, V-clean): mostrar ao gestor o pedido de correção do
 * funcionário (timesheet_periods.correction_reason) ao abrir a folha.
 */
export function correctionRequestText(
  reason: string | null | undefined,
  requestedAt: string | null | undefined,
  timeZone = "Europe/Brussels",
): { title: string; reason: string; hint: string } {
  const when = requestedAt
    ? new Intl.DateTimeFormat("pt-PT", {
        timeZone,
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(requestedAt))
    : null;
  const text = (reason ?? "").trim();
  return {
    title: when ? `Pedido de correção do funcionário (${when})` : "Pedido de correção do funcionário",
    reason: text || "O funcionário não escreveu o motivo.",
    hint: "Corrija os pontos em «Corrigir pontos» abaixo; depois o funcionário confere e assina de novo.",
  };
}
