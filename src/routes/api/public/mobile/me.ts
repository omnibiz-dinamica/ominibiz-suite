import { createFileRoute } from "@tanstack/react-router";

import { Me } from "@/lib/api-schemas/mobile";
import { apiError, apiGet, apiHandlers } from "@/lib/api-route";
import { companyContext } from "@/lib/mobile-api.server";

export const Route = createFileRoute("/api/public/mobile/me")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getMe",
        summary: "Perfil de quem tem sessão iniciada na app móvel.",
        output: Me,
        handler: async ({ supabase, userId }) => {
          const { data: profile, error } = await supabase
            .from("profiles")
            .select("id, full_name, job_title, phone, avatar_url")
            .eq("id", userId)
            .maybeSingle();
          if (error) throw error;
          if (!profile) throw apiError(404, "Perfil não encontrado");
          const company = await companyContext(supabase, userId);
          const { data: blocked, error: blockedError } = await supabase.rpc("my_access_blocked");
          if (blockedError) throw blockedError;
          return {
            id: profile.id,
            fullName: profile.full_name,
            jobTitle: profile.job_title,
            phone: profile.phone,
            avatarUrl: profile.avatar_url,
            companyId: company.companyId,
            companyName: company.companyName,
            timeZone: company.timeZone,
            language: company.language,
            blocked: blocked === true,
          };
        },
      }),
    ),
  },
});
