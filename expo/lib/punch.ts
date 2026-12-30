// Regras puras do ecrã de ponto (sem react-native), testadas em punch.test.ts.

export type PunchPhase = "idle" | "running" | "paused";

export interface OpenPunchLike {
  paused: boolean;
  workedSeconds: number;
}

export function punchPhase(open: OpenPunchLike | null | undefined): PunchPhase {
  if (!open) return "idle";
  return open.paused ? "paused" : "running";
}

/**
 * Segundos trabalhados agora: o servidor diz quantos eram quando respondeu; em andamento soma-se o tempo
 * passado no telemóvel desde essa resposta, em pausa o valor fica parado.
 */
export function elapsedSeconds(open: OpenPunchLike | null | undefined, fetchedAtMs: number, nowMs: number): number {
  if (!open) return 0;
  if (open.paused) return Math.max(0, open.workedSeconds);
  return Math.max(0, open.workedSeconds + Math.floor(Math.max(0, nowMs - fetchedAtMs) / 1000));
}

/** Só se bate entrada numa tarefa por iniciar ou autorizada. */
export function canStartTask(status: string): boolean {
  return status === "pendente" || status === "autorizado";
}

/** "1:05:09" — horas sem zero à esquerda, minutos e segundos com dois dígitos. */
export function clock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h}:${String(m).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

/** Texto para quem bate o ponto quando a base de dados recusa. */
export function punchFailureText(code: string, distanceM: number | null): string {
  switch (code) {
    case "OUT_OF_RADIUS": {
      const far = distanceM != null && Number.isFinite(distanceM) ? ` (a ${Math.round(distanceM)} m)` : "";
      return `Está fora do local da tarefa${far}. Aproxime-se e tente de novo.`;
    }
    case "NO_GPS":
    case "GPS_TIMEOUT":
    case "GPS_DENIED":
    case "LOW_ACCURACY":
      return "É preciso a localização para bater o ponto aqui. Ative a localização do telemóvel e tente de novo.";
    case "ENTRY_ALREADY_OPEN":
      return "Já tem um ponto aberto. Termine-o antes de começar outro.";
    case "INVALID_STATE":
      return "Esta tarefa não pode ser iniciada agora.";
    case "TASK_NOT_FOUND":
      return "A tarefa já não está disponível.";
    default:
      return "Não foi possível registar o ponto. Tente de novo.";
  }
}
