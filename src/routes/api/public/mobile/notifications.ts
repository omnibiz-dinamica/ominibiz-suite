import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { IsoDateTime, NotificationItem } from "@/lib/api-schemas/mobile";
import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { iso } from "@/lib/mobile-api.server";

const PAGE = 30;

export const Route = createFileRoute("/api/public/mobile/notifications")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listNotifications",
        summary: "Notificações de quem chama, das mais recentes para as mais antigas.",
        input: z.object({ before: IsoDateTime.optional() }),
        output: z.object({
          notifications: z.array(NotificationItem),
          unreadCount: z.number().int().nonnegative(),
          /** Passe em `before` para pedir a página seguinte; null quando não há mais. */
          nextBefore: IsoDateTime.nullable(),
        }),
        handler: async ({ input, supabase, userId }) => {
          let query = supabase
            .from("notifications")
            .select("id, title, body, event, priority, task_id, read_at, created_at")
            .eq("user_id", userId)
            .order("created_at", { ascending: false })
            .order("id", { ascending: false })
            .limit(PAGE + 1);
          if (input.before) query = query.lt("created_at", input.before);
          const { data, error } = await query;
          if (error) throw error;
          const { count, error: countError } = await supabase
            .from("notifications")
            .select("id", { count: "exact", head: true })
            .eq("user_id", userId)
            .is("read_at", null);
          if (countError) throw countError;

          const rows = data ?? [];
          const page = rows.slice(0, PAGE);
          const notifications = [];
          for (const n of page) {
            const createdAt = iso(n.created_at);
            if (!createdAt) continue;
            notifications.push({
              id: n.id,
              title: n.title,
              body: n.body,
              event: String(n.event),
              priority: String(n.priority),
              taskId: n.task_id,
              readAt: iso(n.read_at),
              createdAt,
            });
          }
          const last = page[page.length - 1];
          return {
            notifications,
            unreadCount: count ?? 0,
            nextBefore: rows.length > PAGE && last ? iso(last.created_at) : null,
          };
        },
      }),
      apiPost({
        name: "markNotificationsRead",
        summary: "Marca uma notificação (id) ou todas (all) como lidas.",
        input: z.object({ id: z.uuid().optional(), all: z.boolean().optional() }),
        output: z.object({ updated: z.number().int().nonnegative() }),
        handler: async ({ input, supabase }) => {
          if (!input.all && !input.id) throw apiError(400, "Indique a notificação");
          const { data, error } = input.all
            ? await supabase.rpc("notification_mark_read", { _all: true })
            : await supabase.rpc("notification_mark_read", { _id: input.id });
          if (error) throw error;
          return { updated: typeof data === "number" ? data : 0 };
        },
      }),
    ),
  },
});
