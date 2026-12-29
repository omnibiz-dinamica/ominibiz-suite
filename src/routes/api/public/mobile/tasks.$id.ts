import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { TaskDetail } from "@/lib/api-schemas/mobile";
import { apiError, apiGet, apiHandlers } from "@/lib/api-route";
import { deliveryInfo, iso, taskWorkDate } from "@/lib/mobile-api.server";

export const Route = createFileRoute("/api/public/mobile/tasks/$id")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getTask",
        summary: "Detalhe de uma tarefa, com as instruções do cliente.",
        input: z.object({ id: z.uuid() }),
        output: TaskDetail,
        handler: async ({ input, supabase }) => {
          const { data: task, error } = await supabase
            .from("tasks")
            .select(
              "id, title, description, status, client_id, scheduled_for, scheduled_end, recurrence_date, location, started_at, completed_at",
            )
            .eq("id", input.id)
            .is("deleted_at", null)
            .maybeSingle();
          if (error) throw error;
          if (!task) throw apiError(404, "Tarefa não encontrada");

          let client: { name: string; instructions: string | null; address: string | null; geo_address: string | null } | null = null;
          if (task.client_id) {
            const { data, error: clientError } = await supabase
              .from("clients")
              .select("name, instructions, address, geo_address")
              .eq("id", task.client_id)
              .maybeSingle();
            if (clientError) throw clientError;
            client = data;
          }
          const delivery = (await deliveryInfo(supabase, [task.id])).get(task.id);

          return {
            id: task.id,
            title: task.title,
            status: task.status,
            clientName: client?.name ?? null,
            scheduledFor: iso(task.scheduled_for),
            scheduledEnd: iso(task.scheduled_end),
            workDate: taskWorkDate(task),
            location: task.location,
            deliveryReportRequired: delivery?.required ?? false,
            deliveryStatus: delivery?.status ?? "nenhum",
            description: task.description,
            instructions: client?.instructions ?? null,
            address: client?.geo_address ?? client?.address ?? null,
            startedAt: iso(task.started_at),
            completedAt: iso(task.completed_at),
          };
        },
      }),
    ),
  },
});
