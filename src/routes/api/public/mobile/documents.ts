import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { DocumentItem } from "@/lib/api-schemas/mobile";
import { apiGet, apiHandlers } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/mobile/documents")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listMyDocuments",
        summary: "Documentos de identificação e validade de quem chama.",
        output: z.object({ documents: z.array(DocumentItem) }),
        handler: async ({ supabase, userId }) => {
          const { data, error } = await supabase
            .from("employee_documents")
            .select("id, doc_type, doc_label, number, valid_from, valid_until, status")
            .eq("profile_id", userId)
            .order("valid_until", { ascending: true, nullsFirst: false })
            .order("id", { ascending: true })
            .limit(200);
          if (error) throw error;
          return {
            documents: (data ?? []).map((d) => ({
              id: d.id,
              type: d.doc_type,
              label: d.doc_label,
              number: d.number,
              validFrom: d.valid_from,
              validUntil: d.valid_until,
              status: d.status,
            })),
          };
        },
      }),
    ),
  },
});
