import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { RoleGuard } from "@/components/RoleGuard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, LifeBuoy, MessageCircle } from "lucide-react";
import { NewTicketDialog } from "@/components/support/NewTicketDialog";
import {
  TICKET_PRIORITY_LABEL,
  TICKET_PRIORITY_TONE,
  TICKET_STATUS_LABEL,
  TICKET_STATUS_LIST,
  TICKET_STATUS_TONE,
  TICKET_TYPE_LABEL,
  type SupportTicketPriority,
  type SupportTicketStatus,
  type SupportTicketType,
} from "@/lib/support/constants";
import {
  SUPPORT_SORT_OPTIONS,
  SUPPORT_SORT_KEY_COMPANY,
  loadSupportSort,
  saveSupportSort,
  sortSupportTickets,
  type SupportSortOrder,
} from "@/lib/support/sort";
import { ticketMatchesSearch } from "@/lib/support/search";
import { useRealtimeInvalidate } from "@/lib/realtime/subscribe";
import { invalidateSupportCache } from "@/lib/cache/support";
import {
  DESTINATION_EMOJI,
  destinationLabel,
  fetchSupportDestinations,
  supportDestinationsQueryKey,
} from "@/lib/support/destinations";
import { tr } from "@/i18n";

export const Route = createFileRoute("/app/suporte")({
  component: () => (
    <RoleGuard allow={["super_admin", "owner", "manager", "accountant", "secretary", "employee"]}>
      <SupportRouteContent />
    </RoleGuard>
  ),
});

type TicketRow = {
  id: string;
  ticket_number: string;
  company_id: string;
  destination_code: string | null;
  type: SupportTicketType;
  priority: SupportTicketPriority;
  status: SupportTicketStatus;
  title: string;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
  requester_user_id?: string | null;
  created_by_role?: string | null;
};

function SupportRouteContent() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const isListRoute = pathname === "/app/suporte" || pathname === "/app/suporte/";
  return isListRoute ? <SupportListPage /> : <Outlet />;
}

function SupportListPage() {
  const { currentCompanyId, isSuperAdmin, isManager } = useAuth();
  // 22/11/2026: funcionário → "Fale com a empresa" (pedidos à empresa, não ao sistema).
  const employeeView = !isManager && !isSuperAdmin;
  const qc = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<"" | SupportTicketStatus>("");
  const [destinationFilter, setDestinationFilter] = useState<string>("");
  const [showArchived, setShowArchived] = useState(false);
  const [q, setQ] = useState("");
  // Ordenação escolhida pela pessoa (fica no navegador dela).
  const [sortOrder, setSortOrder] = useState<SupportSortOrder>(() =>
    loadSupportSort(SUPPORT_SORT_KEY_COMPANY),
  );
  const changeSort = (v: SupportSortOrder) => {
    setSortOrder(v);
    saveSupportSort(SUPPORT_SORT_KEY_COMPANY, v);
  };

  const destinationsQ = useQuery({
    queryKey: supportDestinationsQueryKey,
    queryFn: fetchSupportDestinations,
    staleTime: 5 * 60 * 1000,
  });
  const destinations = destinationsQ.data ?? [];

  const { data: tickets = [], isLoading } = useQuery<TicketRow[]>({
    queryKey: ["support-tickets", "list", currentCompanyId, statusFilter, destinationFilter, showArchived],
    enabled: !!currentCompanyId,
    queryFn: async () => {
      let query = supabase
        .from("support_tickets")
        .select(
          "id, ticket_number, company_id, destination_code, type, priority, status, title, archived_at, created_at, updated_at, requester_user_id, created_by_role",
        )
        .order("created_at", { ascending: false })
        .limit(200);
      // RLS já filtra por empresa para managers; para super admin operando dentro de empresa, filtramos manualmente
      if (currentCompanyId) query = query.eq("company_id", currentCompanyId);
      if (destinationFilter) query = query.eq("destination_code", destinationFilter);
      if (statusFilter) query = query.eq("status", statusFilter);
      // Arquivamento é só visibilidade (Parte 3B): a lista activa esconde arquivados.
      if (showArchived) query = query.not("archived_at", "is", null);
      else query = query.is("archived_at", null);
      const { data, error } = await query;
      if (error) throw error;
      return (data ?? []) as TicketRow[];
    },
  });


  // SUP-205: nome de quem abriu cada ticket (como nas Notificações).
  const requesterIds = useMemo(
    () => [...new Set(tickets.map((t) => t.requester_user_id).filter(Boolean) as string[])].sort(),
    [tickets],
  );
  const requestersQ = useQuery({
    queryKey: ["support-ticket-requesters", currentCompanyId, requesterIds],
    enabled: requesterIds.length > 0,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, full_name")
        .in("id", requesterIds);
      if (error) throw error;
      return Object.fromEntries(
        (data ?? []).map((p) => [p.id, (p.full_name ?? "").trim()]),
      ) as Record<string, string>;
    },
  });
  const requesterName = (t: TicketRow): string | null => {
    const name = t.requester_user_id ? requestersQ.data?.[t.requester_user_id] : null;
    if (name) return name;
    if (t.created_by_role === "super_admin") return "Suporte OmniBiz";
    return null;
  };

  useRealtimeInvalidate({
    channel: "support",
    table: "support_tickets",
    queryClient: qc,
    invalidate: invalidateSupportCache,
    enabled: !!currentCompanyId,
  });

  const filtered = useMemo(() => {
    // SUP-337: título, número ou pessoa que abriu (sem acentos).
    const found = q.trim()
      ? tickets.filter((t) => ticketMatchesSearch([t.title, t.ticket_number, requesterName(t)], q))
      : tickets;
    return sortSupportTickets(found, sortOrder);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tickets, q, sortOrder, requestersQ.data]);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">
            {employeeView ? tr("Fale com a empresa") : tr("Meu Suporte")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {employeeView
              ? tr("Envie pedidos, dúvidas e problemas à sua empresa: horários, salário, férias, material e outros assuntos.")
              : tr("Envie pedidos, dúvidas e problemas diretamente à equipe do OmniBiz.")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {isSuperAdmin && (
            <Button asChild variant="outline">
              <Link to="/app/admin/suporte">{tr("Central Global")}</Link>
            </Button>
          )}
          <Button onClick={() => setDialogOpen(true)} disabled={!currentCompanyId}>
            <Plus className="mr-1.5 h-4 w-4" /> {employeeView ? tr("Novo pedido") : tr("Novo ticket")}
          </Button>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={tr("Buscar por título, número (SUP-…) ou pessoa")}
          className="max-w-sm"
        />
        <Select
          value={statusFilter || "all"}
          onValueChange={(v) => setStatusFilter(v === "all" ? "" : (v as SupportTicketStatus))}
        >
          <SelectTrigger className="w-56">
            <SelectValue placeholder={tr("Status")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{tr("Todos os status")}</SelectItem>
            {TICKET_STATUS_LIST.map((s) => (
              <SelectItem key={s} value={s}>
                {tr(TICKET_STATUS_LABEL[s])}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={destinationFilter || "all"}
          onValueChange={(v) => setDestinationFilter(v === "all" ? "" : v)}
        >
          <SelectTrigger className="w-56">
            <SelectValue placeholder={tr("Destino")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{tr("Todos os destinos")}</SelectItem>
            {destinations.map((d) => (
              <SelectItem key={d.code} value={d.code}>
                {d.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={sortOrder} onValueChange={(v) => changeSort(v as SupportSortOrder)}>
          <SelectTrigger className="w-full sm:w-96" aria-label={tr("Ordenar")}>
            <SelectValue placeholder={tr("Ordenar")} />
          </SelectTrigger>
          <SelectContent>
            {SUPPORT_SORT_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {/* Parte 3B — arquivados ficam fora da lista activa, sem mudar de status. */}
        <Button
          type="button"
          variant={showArchived ? "default" : "outline"}
          onClick={() => setShowArchived((v) => !v)}
        >
          {showArchived ? tr("A mostrar arquivados") : tr("Mostrar arquivados")}
        </Button>
      </div>


      {isLoading ? (
        <div className="text-sm text-muted-foreground">{tr("Carregando…")}</div>
      ) : filtered.length === 0 ? (
        <div className="grid place-items-center rounded-2xl border border-dashed border-border bg-card p-12 text-center">
          <LifeBuoy className="h-10 w-10 text-muted-foreground" />
          <h2 className="mt-3 font-display text-lg font-semibold">{tr("Nenhum ticket")}</h2>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">
            {employeeView
              ? tr("Ainda não fez nenhum pedido. Use o botão “Novo pedido” para falar com a empresa.")
              : tr("Você ainda não abriu nenhum ticket. Use o botão “Novo ticket” para enviar sua primeira solicitação.")}
          </p>
        </div>
      ) : (
        <ul className="space-y-2">
          {filtered.map((t) => (
            <li key={t.id}>
              <Link
                to="/app/suporte/$id"
                params={{ id: t.id }}
                className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/50 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono text-muted-foreground">{t.ticket_number}</span>
                    <span className={"rounded px-1.5 py-0.5 " + TICKET_STATUS_TONE[t.status]}>
                      {tr(TICKET_STATUS_LABEL[t.status])}
                    </span>
                    <span className={"rounded px-1.5 py-0.5 " + TICKET_PRIORITY_TONE[t.priority]}>
                      {TICKET_PRIORITY_LABEL[t.priority]}
                    </span>
                    <span className="text-muted-foreground">{TICKET_TYPE_LABEL[t.type]}</span>
                    <span className="rounded bg-primary/10 px-1.5 py-0.5 text-primary-ink">
                      {(DESTINATION_EMOJI[t.destination_code ?? ""] ?? "→") + " "}
                      {destinationLabel(t.destination_code, destinations)}
                    </span>
                  </div>
                  <div className="mt-1 truncate text-sm font-medium">{t.title}</div>
                  {requesterName(t) && (
                    <div className="mt-0.5 truncate text-xs text-muted-foreground" data-testid="ticket-requester">
                      {tr("Aberto por")} {requesterName(t)}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <MessageCircle className="h-3.5 w-3.5" />
                  {new Date(t.updated_at).toLocaleString("pt-PT")}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <NewTicketDialog open={dialogOpen} onOpenChange={setDialogOpen} />
    </div>
  );
}
