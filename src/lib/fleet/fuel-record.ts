/**
 * OmniBiz · Frota — regras do registo de abastecimento (20/12/2026).
 * Usadas no registo (funcionário/gestor) e na edição pelo gestor.
 */
export const FUEL_NOTE_MAX = 1000;
/** Tolerância para relógios ligeiramente adiantados. */
const FUTURE_TOLERANCE_MS = 10 * 60_000;

export type FuelInput = {
  recordedAtIso: string | null;
  km: string;
  liters: string;
  pricePerLiter: string;
  note: string;
};

/** Primeiro problema encontrado, ou null se estiver tudo certo. */
export function fuelInputProblem(v: FuelInput, now = new Date()): string | null {
  if (!v.recordedAtIso || Number.isNaN(new Date(v.recordedAtIso).getTime())) return "Indique a data do abastecimento";
  if (new Date(v.recordedAtIso).getTime() > now.getTime() + FUTURE_TOLERANCE_MS)
    return "A data do abastecimento não pode ser no futuro";
  if (!v.km || !v.liters || !v.pricePerLiter) return "Preencha KM, litros e €/litro";
  if (!(Number(v.km) >= 0) || !(Number(v.liters) > 0) || !(Number(v.pricePerLiter) > 0))
    return "KM, litros e €/litro têm de ser números válidos";
  if (v.note.length > FUEL_NOTE_MAX) return `A observação tem no máximo ${FUEL_NOTE_MAX} caracteres`;
  return null;
}

export function fuelAmount(liters: string, pricePerLiter: string): number {
  const l = Number(liters);
  const p = Number(pricePerLiter);
  return l > 0 && p > 0 ? Math.round(l * p * 100) / 100 : 0;
}
