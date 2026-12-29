import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { PunchRecord } from "@/lib/api-schemas/mobile";
import { apiGet, apiHandlers } from "@/lib/api-route";
import { addDays, companyContext, iso, todayIn } from "@/lib/mobile-api.server";

const Row = z.object({
  id: z.string(),
  started_at: z.string(),
  ended_at: z.string().nullable().optional(),
  effective_minutes: z.number().nullable().optional(),
  task_title: z.string().nullable().optional(),
  client_name: z.string().nullable().optional(),
  work_date: z.string().nullable().optional(),
});

export const Route = createFileRoute("/api/public/mobile/punch-history")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listPunchHistory",
        summary: "Últimos registos de ponto fechados de quem chama (sem os anulados).",
        input: z.object({ days: z.number().int().min(1).max(60).optional() }),
        output: z.object({ records: z.array(PunchRecord) }),
        handler: async ({ input, supabase, userId }) => {
          const company = await companyContext(supabase, userId);
          if (!company.companyId) return { records: [] };
          const to = todayIn(company.timeZone);
          const from = addDays(to, -(input.days ?? 14));
          const { data, error } = await supabase.rpc("my_punch_history", {
            _company_id: company.companyId,
            _from: from,
            _to: to,
          });
          if (error) throw error;
          const rows = z.array(Row).safeParse(data ?? []);
          if (!rows.success) return { records: [] };
          const records = [];
          for (const r of rows.data.slice(0, 50)) {
            const startedAt = iso(r.started_at);
            if (!startedAt) continue;
            records.push({
              id: r.id,
              startedAt,
              endedAt: iso(r.ended_at),
              effectiveMinutes: r.effective_minutes ?? null,
              taskTitle: r.task_title ?? null,
              clientName: r.client_name ?? null,
              workDate: r.work_date?.slice(0, 10) ?? null,
            });
          }
          return { records };
        },
      }),
    ),
  },
});
