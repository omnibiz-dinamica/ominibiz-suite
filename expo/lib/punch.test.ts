import { describe, expect, test } from "bun:test";

import { canStartTask, clock, elapsedSeconds, punchFailureText, punchPhase } from "./punch";

describe("ponto na app móvel", () => {
  test("estado: sem ponto, em andamento, em pausa", () => {
    expect(punchPhase(null)).toBe("idle");
    expect(punchPhase({ paused: false, workedSeconds: 10 })).toBe("running");
    expect(punchPhase({ paused: true, workedSeconds: 10 })).toBe("paused");
  });

  test("em andamento o relógio avança; em pausa fica parado", () => {
    expect(elapsedSeconds({ paused: false, workedSeconds: 3600 }, 1_000, 61_000)).toBe(3660);
    expect(elapsedSeconds({ paused: true, workedSeconds: 3600 }, 1_000, 61_000)).toBe(3600);
    expect(elapsedSeconds(null, 1_000, 61_000)).toBe(0);
    // Relógio do telemóvel atrasado nunca tira tempo.
    expect(elapsedSeconds({ paused: false, workedSeconds: 50 }, 5_000, 1_000)).toBe(50);
  });

  test("só tarefas por iniciar ou autorizadas aceitam entrada", () => {
    expect(canStartTask("pendente")).toBe(true);
    expect(canStartTask("autorizado")).toBe(true);
    for (const s of ["em_andamento", "concluido", "cancelado", "ausente", "__unknown__"]) expect(canStartTask(s)).toBe(false);
  });

  test("relógio h:mm:ss", () => {
    expect(clock(0)).toBe("0:00:00");
    expect(clock(3909)).toBe("1:05:09");
    expect(clock(-5)).toBe("0:00:00");
  });

  test("recusas explicadas a quem bate o ponto", () => {
    expect(punchFailureText("OUT_OF_RADIUS", 412.6)).toContain("a 413 m");
    expect(punchFailureText("GPS_DENIED", null)).toContain("localização");
    expect(punchFailureText("QUALQUER", null)).toBe("Não foi possível registar o ponto. Tente de novo.");
  });
});
