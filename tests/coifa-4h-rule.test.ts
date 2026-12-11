import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { COIFA_AUTO_OK_MINUTES, isCoifaAutoOk } from "../src/lib/ponto/coifa-rule";

describe("Conferência — Coifa com 4 h ou mais fica OK (Marco, 11/12/2026)", () => {
  test("rótulo só para Coifa, sem previsto, com 4 h ou mais e status ok", () => {
    expect(COIFA_AUTO_OK_MINUTES).toBe(240);
    expect(isCoifaAutoOk({ status: "ok", client_name: "Coifa CM", planned_minutes: null, real_minutes: 263 })).toBe(true);
    expect(isCoifaAutoOk({ status: "ok", client_name: "COIFAS Antwerpen", planned_minutes: null, real_minutes: 240 })).toBe(true);
    expect(isCoifaAutoOk({ status: "pendente", client_name: "Coifa CM", planned_minutes: null, real_minutes: 200 })).toBe(false);
    expect(isCoifaAutoOk({ status: "ok", client_name: "Escritório", planned_minutes: null, real_minutes: 300 })).toBe(false);
    expect(isCoifaAutoOk({ status: "ok", client_name: "Coifa CM", planned_minutes: 240, real_minutes: 240 })).toBe(false);
  });

  const apply = readFileSync("docs/sql/coifa_4h_20261211_aplicar.sql", "utf8");
  const undo = readFileSync("docs/sql/coifa_4h_20261211_desfazer.sql", "utf8");

  test("SQL: um só bloco DO, guarda md5 da versão lida, cópia e desfazer", () => {
    expect(apply.match(/\bDO \$/g)?.length).toBe(1);
    expect(undo.match(/\bDO \$/g)?.length).toBe(1);
    expect(apply).toContain("b5a91e81cd271b6168681dcc99760f12");
    expect(apply).toContain("x.decision IS NULL");
    expect(apply).toContain("x.real_min >= 240");
    expect(apply).toContain("_omnibiz_fn_backup");
    expect(undo).toContain("EXECUTE b.def");
  });
});
