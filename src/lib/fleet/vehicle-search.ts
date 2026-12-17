/**
 * OmniBiz · Frota — pesquisa de veículos (17/12/2026).
 * Procura por matrícula (com ou sem traços/espaços), marca, modelo e ano,
 * sem distinguir maiúsculas nem acentos. Todas as palavras têm de bater.
 */
export type SearchableVehicle = {
  plate: string;
  brand: string | null;
  model: string | null;
  year?: number | null;
};

const norm = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
const compact = (s: string) => norm(s).replace(/[^a-z0-9]/g, "");

export function vehicleMatches(v: SearchableVehicle, query: string): boolean {
  const words = norm(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const text = norm([v.plate, v.brand, v.model, v.year ?? ""].join(" "));
  const plate = compact(v.plate);
  return words.every((w) => text.includes(w) || (compact(w).length > 0 && plate.includes(compact(w))));
}

export function searchVehicles<T extends SearchableVehicle>(list: T[], query: string): T[] {
  return list.filter((v) => vehicleMatches(v, query));
}
