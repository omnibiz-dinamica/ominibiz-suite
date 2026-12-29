import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { PayslipItem } from "@/lib/api-schemas/mobile";
import { apiGet, apiHandlers } from "@/lib/api-route";
import { iso } from "@/lib/mobile-api.server";

export const Route = createFileRoute("/api/public/mobile/payslips")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listPayslips",
        summary: "Recibos de vencimento de quem chama.",
        output: z.object({ payslips: z.array(PayslipItem) }),
        handler: async ({ supabase, userId }) => {
          const { data, error } = await supabase
            .from("payslips")
            .select("id, original_filename, period_year, period_month, net_amount, gross_amount, created_at")
            .eq("user_id", userId)
            .in("status", ["assigned", "sent"])
            .order("period_year", { ascending: false, nullsFirst: false })
            .order("period_month", { ascending: false, nullsFirst: false })
            .order("id", { ascending: false })
            .limit(120);
          if (error) throw error;
          const payslips = [];
          for (const p of data ?? []) {
            const createdAt = iso(p.created_at);
            if (!createdAt) continue;
            payslips.push({
              id: p.id,
              year: p.period_year,
              month: p.period_month,
              netAmount: p.net_amount,
              grossAmount: p.gross_amount,
              fileName: p.original_filename,
              createdAt,
            });
          }
          return { payslips };
        },
      }),
    ),
  },
});
