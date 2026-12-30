import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { DeliveryReportView } from "@/lib/api-schemas/mobile";
import { apiError, apiGet, apiHandlers, apiPatch } from "@/lib/api-route";
import { deliveryTaskCompany, deliveryView, ensureDeliveryRow, readDeliveryRow } from "@/lib/mobile-api.server";
import { DELIVERY_MAX_PHOTOS, DELIVERY_NOTES_MAX } from "@/lib/tasks/delivery-report";

export const Route = createFileRoute("/api/public/mobile/delivery/$taskId")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getDeliveryReport",
        summary: "Fotos e observações do relatório de entrega de uma tarefa (vazio enquanto não houver rascunho).",
        input: z.object({ taskId: z.uuid() }),
        output: DeliveryReportView,
        handler: async ({ input, supabase }) => {
          const companyId = await deliveryTaskCompany(supabase, input.taskId);
          if (!companyId) throw apiError(404, "Tarefa não encontrada");
          return deliveryView(supabase, await readDeliveryRow(supabase, input.taskId), DELIVERY_MAX_PHOTOS);
        },
      }),
      apiPatch({
        name: "updateDeliveryNotes",
        summary: "Guarda as observações do rascunho do relatório de entrega.",
        input: z.object({ taskId: z.uuid(), notes: z.string().max(DELIVERY_NOTES_MAX) }),
        output: DeliveryReportView,
        handler: async ({ input, supabase }) => {
          const companyId = await deliveryTaskCompany(supabase, input.taskId);
          if (!companyId) throw apiError(404, "Tarefa não encontrada");
          const row = await ensureDeliveryRow(supabase, input.taskId, companyId);
          if (row.status === "enviado") throw apiError(409, "O relatório já foi enviado");
          const { data, error } = await supabase
            .from("task_delivery_reports")
            .update({ notes: input.notes })
            .eq("id", row.id)
            .select("id, company_id, status, before_paths, after_paths, notes")
            .single();
          if (error) throw error;
          return deliveryView(supabase, data, DELIVERY_MAX_PHOTOS);
        },
      }),
    ),
  },
});
