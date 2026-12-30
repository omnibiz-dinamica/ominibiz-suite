import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { PunchActionInput, PunchActionResult, PunchState } from "@/lib/api-schemas/mobile";
import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { iso, workedSeconds } from "@/lib/mobile-api.server";

// Resposta das funções punch_*_v2 da base de dados: { success, code, message, data }.
const RpcResult = z.object({
  success: z.boolean().optional(),
  code: z.string().optional(),
  message: z.string().nullable().optional(),
  data: z
    .object({ time_entry_id: z.string().optional(), distance_m: z.number().nullable().optional() })
    .nullable()
    .optional(),
});

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const Route = createFileRoute("/api/public/mobile/punch")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getPunchState",
        summary: "Ponto aberto de quem chama (ou nenhum).",
        output: PunchState,
        handler: async ({ supabase, userId }) => {
          const nowMs = Date.now();
          const { data: entry, error } = await supabase
            .from("time_entries")
            .select("id, task_id, started_at, paused_at, resumed_at, prior_pause_seconds")
            .eq("user_id", userId)
            .is("ended_at", null)
            .order("started_at", { ascending: false })
            .limit(1)
            .maybeSingle();
          if (error) throw error;
          const startedAt = iso(entry?.started_at);
          if (!entry || !startedAt) return { serverNow: new Date(nowMs).toISOString(), open: null };

          let taskTitle: string | null = null;
          let clientName: string | null = null;
          if (entry.task_id) {
            const { data: task } = await supabase.from("tasks").select("title, client_id").eq("id", entry.task_id).maybeSingle();
            taskTitle = task?.title ?? null;
            if (task?.client_id) {
              const { data: client } = await supabase.from("clients").select("name").eq("id", task.client_id).maybeSingle();
              clientName = client?.name ?? null;
            }
          }
          // Igual a punchState() do site: em pausa enquanto a pausa atual não foi retomada.
          const paused = !!entry.paused_at && !entry.resumed_at;
          return {
            serverNow: new Date(nowMs).toISOString(),
            open: {
              timeEntryId: entry.id,
              taskId: entry.task_id,
              taskTitle,
              clientName,
              startedAt,
              paused,
              pausedAt: paused ? iso(entry.paused_at) : null,
              workedSeconds: workedSeconds(entry, nowMs),
            },
          };
        },
      }),
      apiPost({
        name: "punchAction",
        summary: "Entrada, pausa, retomada ou saída, com a leitura de GPS do telemóvel. As regras ficam na base de dados.",
        input: PunchActionInput,
        output: PunchActionResult,
        handler: async ({ input, supabase, request }) => {
          if (input.op === "start" && !input.taskId) throw apiError(400, "Indique a tarefa");
          if (input.op !== "start" && !input.timeEntryId) throw apiError(400, "Indique o registo de ponto");
          const payload = {
            ...(input.op === "start" ? { task_id: input.taskId } : { time_entry_id: input.timeEntryId }),
            lat: input.lat ?? null,
            lng: input.lng ?? null,
            accuracy_m: input.accuracyM ?? null,
            gps_status: input.gpsStatus,
            captured_at: input.capturedAt ?? null,
            reason_text: input.reasonText || null,
            device_fingerprint: {
              app: "mobile",
              platform: input.platform ?? request.headers.get("App-Platform"),
              app_version: request.headers.get("App-Version"),
            },
          };
          // Na saída, a tarefa do registo é dada como concluída a seguir — como faz o site.
          let stopTaskId: string | null = null;
          if (input.op === "stop" && input.timeEntryId) {
            const { data: entry } = await supabase.from("time_entries").select("task_id").eq("id", input.timeEntryId).maybeSingle();
            stopTaskId = entry?.task_id ?? null;
          }
          const call =
            input.op === "start"
              ? supabase.rpc("punch_start_v2", { p_input: payload })
              : input.op === "pause"
                ? supabase.rpc("punch_pause_v2", { p_input: payload })
                : input.op === "resume"
                  ? supabase.rpc("punch_resume_v2", { p_input: payload })
                  : supabase.rpc("punch_stop_v2", { p_input: payload });
          const { data, error } = await call;
          if (error) throw error;
          const parsed = RpcResult.safeParse(data ?? {});
          const result = parsed.success ? parsed.data : {};
          const entryId = result.data?.time_entry_id;
          let taskCompleted: boolean | undefined;
          if (input.op === "stop" && result.success === true) {
            taskCompleted = false;
            if (stopTaskId) {
              // As regras de conclusão ficam em task_transition; se recusar, o ponto fica fechado na mesma.
              const { error: transitionError } = await supabase.rpc("task_transition", { _task_id: stopTaskId, _action: "concluir" });
              taskCompleted = !transitionError;
            }
          }
          return {
            success: result.success === true,
            code: result.code ?? "UNKNOWN",
            message: result.message ?? null,
            timeEntryId: entryId && UUID.test(entryId) ? entryId : null,
            distanceM: result.data?.distance_m ?? null,
            ...(taskCompleted === undefined ? {} : { taskCompleted }),
          };
        },
      }),
    ),
  },
});
