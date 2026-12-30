// Datas, horas e valores em português, no fuso da empresa.

const FALLBACK_ZONE = "Europe/Lisbon";

function fmt(options: Intl.DateTimeFormatOptions, timeZone: string): Intl.DateTimeFormat {
  try {
    return new Intl.DateTimeFormat("pt-PT", { ...options, timeZone });
  } catch {
    return new Intl.DateTimeFormat("pt-PT", { ...options, timeZone: FALLBACK_ZONE });
  }
}

/** "08:05" */
export function formatTime(iso: string | null | undefined, timeZone: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return fmt({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" }, timeZone).format(d);
}

/** "08:05 – 12:30", ou só o início quando não há fim. */
export function formatTimeRange(from: string | null | undefined, to: string | null | undefined, timeZone: string): string {
  const a = formatTime(from, timeZone);
  const b = formatTime(to, timeZone);
  if (a && b) return `${a} – ${b}`;
  return a || b;
}

/** Dia de calendário AAAA-MM-DD → "quarta, 30 de dezembro". */
export function formatDayKey(day: string | null | undefined, long = true): string {
  if (!day) return "";
  const d = new Date(`${day}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return "";
  return fmt(long ? { weekday: "long", day: "numeric", month: "long" } : { day: "numeric", month: "short" }, "UTC").format(d);
}

/** Dia (AAAA-MM-DD) de um instante no fuso indicado. */
export function dayKeyOf(iso: string, timeZone: string): string {
  const d = new Date(iso);
  const parts = fmt({ year: "numeric", month: "2-digit", day: "2-digit" }, timeZone).formatToParts(d);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** "hoje, 14:05", "ontem, 09:10" ou "28 dez., 16:40". */
export function formatWhen(iso: string, timeZone: string, now: Date = new Date()): string {
  const day = dayKeyOf(iso, timeZone);
  const today = dayKeyOf(now.toISOString(), timeZone);
  const yesterday = dayKeyOf(new Date(now.getTime() - 86_400_000).toISOString(), timeZone);
  const time = formatTime(iso, timeZone);
  if (day === today) return `hoje, ${time}`;
  if (day === yesterday) return `ontem, ${time}`;
  return `${formatDayKey(day, false)}, ${time}`;
}

/** 455 → "7 h 35 min" */
export function formatMinutes(minutes: number | null | undefined): string {
  if (minutes == null || !Number.isFinite(minutes)) return "";
  const m = Math.max(0, Math.round(minutes));
  const h = Math.floor(m / 60);
  if (h === 0) return `${m} min`;
  return m % 60 === 0 ? `${h} h` : `${h} h ${m % 60} min`;
}

export function formatMoney(amount: number | null | undefined): string {
  if (amount == null || !Number.isFinite(amount)) return "";
  try {
    return new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" }).format(amount);
  } catch {
    return `${amount.toFixed(2)} €`;
  }
}

const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/** (2026, 12) → "Dezembro de 2026" */
export function formatPeriod(year: number | null, month: number | null): string {
  const name = month && month >= 1 && month <= 12 ? MONTHS[month - 1] : null;
  if (name && year) return `${name[0]?.toUpperCase()}${name.slice(1)} de ${year}`;
  if (year) return String(year);
  return "";
}

export const TASK_STATUS_LABEL: Record<string, string> = {
  pendente: "Por iniciar",
  autorizado: "Autorizada",
  em_andamento: "Em andamento",
  concluido: "Concluída",
  cancelado: "Cancelada",
  ausente: "Ausente",
};

export function taskStatusLabel(status: string): string {
  return TASK_STATUS_LABEL[status] ?? "Outro estado";
}
