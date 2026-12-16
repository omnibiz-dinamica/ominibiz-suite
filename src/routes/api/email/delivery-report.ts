/**
 * OmniBiz · 16/12/2026 — E-mail do relatório de entrega com o PDF em anexo.
 *
 * Como no sistema de referência ("Oplevering dampkappen"), quem submete o
 * relatório recebe logo o PDF no e-mail. O PDF está no bucket privado
 * task-delivery, por isso o envio é feito aqui no servidor:
 *  1) valida o utilizador pelo token;
 *  2) lê o relatório COM as permissões do utilizador (RLS) — só segue se ele o
 *     puder ver, se estiver "enviado" e se foi ele que o submeteu;
 *  3) descarrega o PDF com a chave de serviço e envia-o em anexo para o e-mail
 *     do próprio utilizador, na língua do relatório.
 * Regista o resultado em email_send_log (sent | suppressed | failed).
 */
import { createClient } from "@supabase/supabase-js";
import { createFileRoute } from "@tanstack/react-router";
import { sendTemplateEmail } from "@/lib/email-templates/send-email";
import { deliveryPdfFileName } from "@/lib/tasks/delivery-report";

const SUBJECT: Record<string, string> = {
  "pt-BR": "Relatório de entrega",
  en: "Delivery report",
  "nl-BE": "Opleveringsrapport",
  "fr-BE": "Rapport de livraison",
};

export const Route = createFileRoute("/api/email/delivery-report")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
        const anonKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
        const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
        if (!supabaseUrl || !anonKey || !serviceKey) {
          return Response.json({ error: "Server configuration error" }, { status: 500 });
        }

        const authHeader = request.headers.get("Authorization");
        if (!authHeader?.startsWith("Bearer ")) return Response.json({ error: "Unauthorized" }, { status: 401 });
        const token = authHeader.slice("Bearer ".length).trim();

        const admin = createClient(supabaseUrl, serviceKey);
        const {
          data: { user },
          error: authError,
        } = await admin.auth.getUser(token);
        if (authError || !user?.email) return Response.json({ error: "Unauthorized" }, { status: 401 });

        let reportId = "";
        let appUrl: string | undefined;
        try {
          const body = await request.json();
          reportId = String(body.reportId ?? "");
          if (typeof body.appUrl === "string" && body.appUrl.startsWith("http")) appUrl = body.appUrl;
        } catch {
          return Response.json({ error: "Invalid JSON" }, { status: 400 });
        }
        if (!/^[0-9a-f-]{36}$/i.test(reportId)) return Response.json({ error: "reportId inválido" }, { status: 400 });

        // Leitura com as permissões do próprio utilizador (RLS).
        const asUser = createClient(supabaseUrl, anonKey, {
          global: { headers: { Authorization: `Bearer ${token}` } },
          auth: { persistSession: false, autoRefreshToken: false },
        });
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const { data: report, error: repErr } = await (asUser.from("task_delivery_reports" as never) as any)
          .select("id, company_id, task_id, status, report_number, pdf_path, language, submitted_by, submitted_at")
          .eq("id", reportId)
          .maybeSingle();
        if (repErr || !report) return Response.json({ error: "Relatório não encontrado" }, { status: 404 });
        if (report.status !== "enviado" || !report.pdf_path) {
          return Response.json({ error: "O relatório ainda não foi enviado" }, { status: 409 });
        }
        if (report.submitted_by !== user.id) {
          return Response.json({ error: "Só quem enviou o relatório recebe o e-mail" }, { status: 403 });
        }

        const [{ data: task }, { data: company }, pdf] = await Promise.all([
          admin.from("tasks").select("title, client:clients(name)").eq("id", report.task_id).maybeSingle(),
          admin.from("companies").select("name, logo_url, primary_color").eq("id", report.company_id).maybeSingle(),
          admin.storage.from("task-delivery").download(report.pdf_path),
        ]);
        if (pdf.error || !pdf.data) return Response.json({ error: "PDF indisponível" }, { status: 404 });

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const t = task as any;
        const clientName: string = t?.client?.name || t?.title || "—";
        const language: string = report.language && SUBJECT[report.language] ? report.language : "pt-BR";
        const fileName = deliveryPdfFileName(clientName, report.report_number);

        async function logSend(status: string, errorMessage?: string) {
          await admin.from("email_send_log").insert({
            template_name: "delivery_report",
            recipient_email: user!.email!,
            status,
            ...(errorMessage ? { error_message: errorMessage } : {}),
          });
        }

        try {
          const result = await sendTemplateEmail("delivery_report", user.email, {
            idempotencyKey: `delivery-report-pdf-${report.id}-${report.submitted_at ?? ""}`,
            templateData: {
              language,
              clientName,
              reportNumber: report.report_number,
              attached: true,
              appUrl,
              subject: `${SUBJECT[language]} — ${clientName}`,
              companyName: company?.name,
              companyLogoUrl: company?.logo_url ?? undefined,
              companyPrimaryColor: company?.primary_color ?? undefined,
            },
            attachments: [{ filename: fileName, content: pdf.data, content_type: "application/pdf" }],
          });
          if (!result.sent) {
            await logSend("suppressed");
            return Response.json({ success: false, reason: "email_suppressed" });
          }
          await logSend("sent");
          return Response.json({ success: true });
        } catch (error) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const e = error as any;
          const message = String(e?.message ?? "Unknown send error").slice(0, 400);
          await logSend("failed", [e?.code, e?.rule, message].filter(Boolean).join(" · "));
          console.error("Failed to send delivery report email", { code: e?.code, rule: e?.rule, message });
          return Response.json({ error: "Failed to send email" }, { status: 500 });
        }
      },
    },
  },
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
} as any);
