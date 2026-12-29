import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers } from "@/lib/api-route";

const LINK_SECONDS = 300;

export const Route = createFileRoute("/api/public/mobile/payslips/$id/link")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getPayslipLink",
        summary: "Ligação temporária (5 minutos) para abrir o PDF de um recibo próprio.",
        input: z.object({ id: z.uuid() }),
        output: z.object({ url: z.url(), fileName: z.string(), expiresInSeconds: z.number().int().positive() }),
        handler: async ({ input, supabase, userId }) => {
          const { data: payslip, error } = await supabase
            .from("payslips")
            .select("storage_path, original_filename")
            .eq("id", input.id)
            .eq("user_id", userId)
            .maybeSingle();
          if (error) throw error;
          if (!payslip) throw apiError(404, "Recibo não encontrado");
          const { data: signed, error: signError } = await supabase.storage
            .from("payslips")
            .createSignedUrl(payslip.storage_path, LINK_SECONDS);
          if (signError || !signed?.signedUrl) throw apiError(404, "Ficheiro do recibo indisponível");
          return { url: signed.signedUrl, fileName: payslip.original_filename, expiresInSeconds: LINK_SECONDS };
        },
      }),
    ),
  },
});
