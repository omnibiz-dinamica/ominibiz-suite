import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { searchVehicles, vehicleMatches } from "../src/lib/fleet/vehicle-search";

const cars = [
  { plate: "1-ABC-234", brand: "Renault", model: "Kangoo", year: 2021 },
  { plate: "27-HX-50", brand: "Citroën", model: "Berlingo", year: 2019 },
  { plate: "2-XYZ-999", brand: "Volkswagen", model: "Caddy", year: null },
];

describe("Frota — pesquisa de veículos (17/12/2026)", () => {
  test("matrícula com ou sem traços, marca/modelo sem acentos, várias palavras", () => {
    expect(searchVehicles(cars, "27hx").map((c) => c.plate)).toEqual(["27-HX-50"]);
    expect(searchVehicles(cars, "1 abc").map((c) => c.plate)).toEqual(["1-ABC-234"]);
    expect(searchVehicles(cars, "citroen").map((c) => c.plate)).toEqual(["27-HX-50"]);
    expect(searchVehicles(cars, "renault kangoo").map((c) => c.plate)).toEqual(["1-ABC-234"]);
    expect(searchVehicles(cars, "2019")).toHaveLength(1);
    expect(searchVehicles(cars, "")).toHaveLength(3);
    expect(vehicleMatches(cars[2], "tesla")).toBe(false);
  });
  test("o formulário de abastecimento usa a pesquisa", () => {
    const page = readFileSync(new URL("../src/routes/app.frota.tsx", import.meta.url), "utf8");
    expect(page).toContain("<VehiclePicker vehicles={vehicles} value={vehicleId} onChange={setVehicleId} />");
    expect(page).toContain('data-testid="fleet-vehicle-search"');
  });
});
