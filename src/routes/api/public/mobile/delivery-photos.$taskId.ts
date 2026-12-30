import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { DeliveryPhotoKind, DeliveryReportView } from "@/lib/api-schemas/mobile";
import { apiDelete, apiError, apiHandlers, apiPost, apiPut } from "@/lib/api-route";
import { deliveryTaskCompany, deliveryView, ensureDeliveryRow, readDeliveryRow } from "@/lib/mobile-api.server";
import { deliveryPhotoRoom, isDeliveryPhotoPath } from "@/lib/mobile-delivery";
import { DELIVERY_MAX_PHOTOS, deliveryPath } from "@/lib/tasks/delivery-report";

const COLUMNS = "id, company_id, status, before_paths, after_paths, notes";
const PhotoRef = z.object({ taskId: z.uuid(), kind: DeliveryPhotoKind, path: z.string().max(300) });

export const Route = createFileRoute("/api/public/mobile/delivery-photos/$taskId")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "createDeliveryPhotoUpload",
        summary: "Ligação de envio para uma foto (antes/depois) do relatório de entrega. A foto só conta depois de addDeliveryPhoto.",
        input: z.object({ taskId: z.uuid(), kind: DeliveryPhotoKind }),
        output: z.object({ path: z.string(), uploadUrl: z.url() }),
        handler: async ({ input, supabase }) => {
          const companyId = await deliveryTaskCompany(supabase, input.taskId);
          if (!companyId) throw apiError(404, "Tarefa não encontrada");
          const row = await ensureDeliveryRow(supabase, input.taskId, companyId);
          if (row.status === "enviado") throw apiError(409, "O relatório já foi enviado");
          const current = input.kind === "antes" ? row.before_paths : row.after_paths;
          if (deliveryPhotoRoom(current.length, DELIVERY_MAX_PHOTOS) === 0) throw apiError(409, `Máximo de ${DELIVERY_MAX_PHOTOS} fotos`);
          const path = deliveryPath(companyId, input.taskId, input.kind, "jpg");
          const { data, error } = await supabase.storage.from("task-delivery").createSignedUploadUrl(path);
          if (error || !data?.signedUrl) throw apiError(403, "Não é possível juntar fotos a esta tarefa");
          return { path, uploadUrl: data.signedUrl };
        },
      }),
      apiPut({
        name: "addDeliveryPhoto",
        summary: "Junta ao rascunho uma foto já enviada pela ligação de createDeliveryPhotoUpload.",
        input: PhotoRef,
        output: DeliveryReportView,
        handler: async ({ input, supabase }) => {
          const companyId = await deliveryTaskCompany(supabase, input.taskId);
          if (!companyId) throw apiError(404, "Tarefa não encontrada");
          if (!isDeliveryPhotoPath(input.path, companyId, input.taskId, input.kind)) throw apiError(400, "Foto inválida");
          const row = await ensureDeliveryRow(supabase, input.taskId, companyId);
          if (row.status === "enviado") throw apiError(409, "O relatório já foi enviado");
          const field = input.kind === "antes" ? "before_paths" : "after_paths";
          const current = row[field];
          if (current.includes(input.path)) return deliveryView(supabase, row, DELIVERY_MAX_PHOTOS);
          if (deliveryPhotoRoom(current.length, DELIVERY_MAX_PHOTOS) === 0) throw apiError(409, `Máximo de ${DELIVERY_MAX_PHOTOS} fotos`);
          // O ficheiro tem de existir: uma ligação temporária só é emitida para ficheiros reais.
          const { data: check } = await supabase.storage.from("task-delivery").createSignedUrl(input.path, 60);
          if (!check?.signedUrl) throw apiError(400, "A foto não chegou ao servidor");
          const next = [...current, input.path];
          const { data, error } = await supabase
            .from("task_delivery_reports")
            .update(input.kind === "antes" ? { before_paths: next } : { after_paths: next })
            .eq("id", row.id)
            .select(COLUMNS)
            .single();
          if (error) throw error;
          return deliveryView(supabase, data, DELIVERY_MAX_PHOTOS);
        },
      }),
      apiDelete({
        name: "removeDeliveryPhoto",
        summary: "Retira uma foto do rascunho do relatório de entrega e apaga o ficheiro.",
        input: PhotoRef,
        output: DeliveryReportView,
        handler: async ({ input, supabase }) => {
          const companyId = await deliveryTaskCompany(supabase, input.taskId);
          if (!companyId) throw apiError(404, "Tarefa não encontrada");
          const row = await readDeliveryRow(supabase, input.taskId);
          if (!row) throw apiError(404, "Relatório não encontrado");
          if (row.status === "enviado") throw apiError(409, "O relatório já foi enviado");
          const field = input.kind === "antes" ? "before_paths" : "after_paths";
          if (!row[field].includes(input.path)) return deliveryView(supabase, row, DELIVERY_MAX_PHOTOS);
          const next = row[field].filter((p) => p !== input.path);
          const { data, error } = await supabase
            .from("task_delivery_reports")
            .update(input.kind === "antes" ? { before_paths: next } : { after_paths: next })
            .eq("id", row.id)
            .select(COLUMNS)
            .single();
          if (error) throw error;
          await supabase.storage.from("task-delivery").remove([input.path]);
          return deliveryView(supabase, data, DELIVERY_MAX_PHOTOS);
        },
      }),
    ),
  },
});
