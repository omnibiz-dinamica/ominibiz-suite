// Ajudas de servidor para as operações da app móvel (src/routes/api/public/mobile).
import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";

export const DEFAULT_TIME_ZONE = "Europe/Lisbon";

/** Normaliza um timestamp do banco para ISO com "Z"; devolve null quando vazio ou ilegível. */
export function iso(value: string | null | undefined): string | null {
  if (!value) return null;
  const ms = new Date(value).getTime();
  return Number.isNaN(ms) ? null : new Date(ms).toISOString();
}

/** Data de hoje (AAAA-MM-DD) no fuso indicado. */
export function todayIn(timeZone: string, now: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

/** Soma `days` a uma data AAAA-MM-DD. */
export function addDays(day: string, days: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Dia de trabalho da tarefa, igual ao do site: a ocorrência manda; senão o dia (UTC) do início previsto. */
export function taskWorkDate(task: { recurrence_date: string | null; scheduled_for: string | null }): string | null {
  if (task.recurrence_date) return task.recurrence_date;
  return iso(task.scheduled_for)?.slice(0, 10) ?? null;
}

/** Segundos trabalhados sem pausas — mesma conta de effectiveSecondsNow() do site. */
export function workedSeconds(
  entry: { started_at: string; paused_at: string | null; resumed_at: string | null; prior_pause_seconds: number | null },
  nowMs: number,
): number {
  const start = new Date(entry.started_at).getTime();
  let pauseMs = 0;
  if (entry.paused_at) {
    const paused = new Date(entry.paused_at).getTime();
    const resumed = entry.resumed_at ? new Date(entry.resumed_at).getTime() : nowMs;
    pauseMs = Math.max(0, resumed - paused);
  }
  pauseMs += Math.max(0, Number(entry.prior_pause_seconds ?? 0) || 0) * 1000;
  return Math.max(0, Math.floor((nowMs - start - pauseMs) / 1000));
}

export interface CompanyContext {
  companyId: string | null;
  companyName: string | null;
  timeZone: string;
  language: string | null;
}

/** Empresa ativa do utilizador e o seu fuso (a leitura respeita as permissões de quem chama). */
export async function companyContext(supabase: SupabaseClient<Database>, userId: string): Promise<CompanyContext> {
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("current_company_id, company_id_primary")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw error;
  const companyId = profile?.current_company_id ?? profile?.company_id_primary ?? null;
  if (!companyId) return { companyId: null, companyName: null, timeZone: DEFAULT_TIME_ZONE, language: null };
  const { data: company } = await supabase
    .from("companies")
    .select("name, timezone, language")
    .eq("id", companyId)
    .maybeSingle();
  return {
    companyId,
    companyName: company?.name ?? null,
    timeZone: company?.timezone?.trim() || DEFAULT_TIME_ZONE,
    language: company?.language ?? null,
  };
}

type DeliveryInfo = { required: boolean; status: "nenhum" | "rascunho" | "enviado" };

/** Estado do relatório de entrega por tarefa, pela mesma função que o site usa. */
export async function deliveryInfo(supabase: SupabaseClient<Database>, taskIds: string[]): Promise<Map<string, DeliveryInfo>> {
  const out = new Map<string, DeliveryInfo>();
  if (taskIds.length === 0) return out;
  const { data, error } = await supabase.rpc("task_delivery_status", { _task_ids: taskIds });
  if (error) throw error;
  for (const row of data ?? []) {
    const status = row.status === "rascunho" || row.status === "enviado" ? row.status : "nenhum";
    out.set(row.task_id, { required: row.required === true, status });
  }
  return out;
}

const DELIVERY_LINK_SECONDS = 60 * 30;

export interface DeliveryRow {
  id: string;
  company_id: string;
  status: string;
  before_paths: string[];
  after_paths: string[];
  notes: string | null;
}

const DELIVERY_COLUMNS = "id, company_id, status, before_paths, after_paths, notes";

/** Empresa da tarefa (a leitura respeita as permissões de quem chama); null quando não existe ou não é visível. */
export async function deliveryTaskCompany(supabase: SupabaseClient<Database>, taskId: string): Promise<string | null> {
  const { data, error } = await supabase.from("tasks").select("company_id").eq("id", taskId).is("deleted_at", null).maybeSingle();
  if (error) throw error;
  return data?.company_id ?? null;
}

export async function readDeliveryRow(supabase: SupabaseClient<Database>, taskId: string): Promise<DeliveryRow | null> {
  const { data, error } = await supabase.from("task_delivery_reports").select(DELIVERY_COLUMNS).eq("task_id", taskId).maybeSingle();
  if (error) throw error;
  return data;
}

/** Rascunho do relatório, criado na primeira foto ou observação — como ensureDeliveryDraft() do site. */
export async function ensureDeliveryRow(supabase: SupabaseClient<Database>, taskId: string, companyId: string): Promise<DeliveryRow> {
  const existing = await readDeliveryRow(supabase, taskId);
  if (existing) return existing;
  const { data, error } = await supabase
    .from("task_delivery_reports")
    .insert({ task_id: taskId, company_id: companyId })
    .select(DELIVERY_COLUMNS)
    .single();
  if (error) {
    // Outro aparelho pode ter criado ao mesmo tempo: lê de novo.
    const again = await readDeliveryRow(supabase, taskId);
    if (again) return again;
    throw error;
  }
  return data;
}

/** Forma devolvida à app: fotos com ligação temporária e observações. */
export async function deliveryView(supabase: SupabaseClient<Database>, row: DeliveryRow | null, maxPhotos: number) {
  const paths = row ? [...row.before_paths, ...row.after_paths] : [];
  const urls = new Map<string, string>();
  if (paths.length > 0) {
    const { data } = await supabase.storage.from("task-delivery").createSignedUrls(paths, DELIVERY_LINK_SECONDS);
    for (const item of data ?? []) if (item.path && item.signedUrl) urls.set(item.path, item.signedUrl);
  }
  const photo = (path: string) => ({ path, url: urls.get(path) ?? null });
  const sent = row?.status === "enviado";
  return {
    status: sent ? ("enviado" as const) : row ? ("rascunho" as const) : ("nenhum" as const),
    canEdit: !sent,
    maxPhotos,
    before: (row?.before_paths ?? []).map(photo),
    after: (row?.after_paths ?? []).map(photo),
    notes: row?.notes ?? null,
  };
}
