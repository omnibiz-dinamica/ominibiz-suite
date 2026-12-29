import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { DayKey, TaskSummary } from "@/lib/api-schemas/mobile";
import { apiGet, apiHandlers } from "@/lib/api-route";
import { addDays, companyContext, deliveryInfo, iso, taskWorkDate, todayIn } from "@/lib/mobile-api.server";

export const Route = createFileRoute("/api/public/mobile/tasks")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listTasks",
        summary: "Tarefas atribuídas a quem chama num dia (por omissão, hoje no fuso da empresa).",
        input: z.object({ date: DayKey.optional() }),
        output: z.object({ date: DayKey, tasks: z.array(TaskSummary) }),
        handler: async ({ input, supabase, userId }) => {
          const company = await companyContext(supabase, userId);
          const day = input.date ?? todayIn(company.timeZone);
          const next = addDays(day, 1);
          // Mesmo critério de dia do site: a ocorrência manda; senão o dia (UTC) do início previsto.
          // Uma tarefa em andamento aparece sempre, para o ponto aberto nunca ficar escondido.
          const { data, error } = await supabase
            .from("tasks")
            .select(
              "id, title, status, client_id, scheduled_for, scheduled_end, recurrence_date, location, assigned_to, cancelled_by, refused_by",
            )
            .eq("assigned_to", userId)
            .is("archived_at", null)
            .is("deleted_at", null)
            .or(
              `recurrence_date.eq.${day},and(recurrence_date.is.null,scheduled_for.gte."${day}T00:00:00Z",scheduled_for.lt."${next}T00:00:00Z"),status.eq.em_andamento`,
            )
            .order("scheduled_for", { ascending: true, nullsFirst: false })
            .order("id", { ascending: true })
            .limit(200);
          if (error) throw error;
          // Tarefas que o próprio funcionário recusou saem da lista, como no site.
          const rows = (data ?? []).filter(
            (t) => !(t.status === "cancelado" && (t.cancelled_by === userId || t.refused_by === userId)),
          );

          const clientIds = [...new Set(rows.map((t) => t.client_id).filter((id): id is string => !!id))];
          const clientNames = new Map<string, string>();
          if (clientIds.length > 0) {
            const { data: clients, error: clientsError } = await supabase.from("clients").select("id, name").in("id", clientIds);
            if (clientsError) throw clientsError;
            for (const c of clients ?? []) clientNames.set(c.id, c.name);
          }
          const delivery = await deliveryInfo(
            supabase,
            rows.map((t) => t.id),
          );

          return {
            date: day,
            tasks: rows.map((t) => ({
              id: t.id,
              title: t.title,
              status: t.status,
              clientName: t.client_id ? (clientNames.get(t.client_id) ?? null) : null,
              scheduledFor: iso(t.scheduled_for),
              scheduledEnd: iso(t.scheduled_end),
              workDate: taskWorkDate(t),
              location: t.location,
              deliveryReportRequired: delivery.get(t.id)?.required ?? false,
              deliveryStatus: delivery.get(t.id)?.status ?? "nenhum",
            })),
          };
        },
      }),
    ),
  },
});
