import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { RoleGuard } from "@/components/RoleGuard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Building2, MessageCircle, X } from "lucide-react";
import {
  TICKET_PRIORITY_LABEL,
  TICKET_PRIORITY_LIST,
  TICKET_PRIORITY_TONE,
  TICKET_STATUS_LABEL,
  TICKET_STATUS_LIST,
  TICKET_STATUS_TONE,
  TICKET_TYPE_LABEL,
  TICKET_TYPE_LIST,
  type SupportTicketType,
  type SupportTicketPriority,
  type SupportTicketStatus,
} from "@/lib/support/constants";
import {
  SUPPORT_SORT_OPTIONS,
  SUPPORT_SORT_KEY_GLOBAL,
  loadSupportSort,
  saveSupportSort,
  sortSupportTickets,
  supportSortDescription,
  type SupportSortOrder,
} from "@/lib/support/sort";
import { ticketMatchesSearch } from "@/lib/support/search";
import { useRealtimeInvalidate } from "@/lib/realtime/subscribe";
import { invalidateSupportCache } from "@/lib/cache/support";
import { DuplicateClustersPanel } from "@/components/support/DuplicateClustersPanel";
import { PlatformSupportSettingsCard } from "@/components/support/PlatformSupportSettingsCard";
import {
  DESTINATION_EMOJI,
  destinationLabel,
  fetchSupportDestinations,
  supportDestinationsQueryKey,
} from "@/lib/support/destinations";


export const Route = createFileRoute("/app/admin/suporte")({
  component: () => (
    <RoleGuard allow={["super_admin"]}>
      <SupportAdminPage />
    </RoleGuard>
  ),
});

type Row = {
  id: string;
  ticket_number: string;
  company_id: string;
  destination_code: string | null;
  type: SupportTicketType;
  priority: SupportTicketPriority;
  status: SupportTicketStatus;
  title: string;
  description: string;
  module: string | null;
  first_response_at: string | null;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
  requester_user_id?: string | null;
  created_by_role?: string | null;
  companies: { name: string } | null;
};

type CompanyRow = {
  id: string;
  name: string;
  status: string | null;
  created_at: string;
};

function SupportAdminPage() {
  const qc = useQueryClient();
  const [status, setStatus] = useState<"" | SupportTicketStatus>("");
  const [priority, setPriority] = useState<"" | SupportTicketPriority>("");
  const [type, setType] = useState<"" | SupportTicketType>("");
  const [companyId, setCompanyId] = useState<string>("");
  // Destino (fila) do ticket: Suporte / Desenvolvimento, Secretaria, Contabilidade…
  const [destination, setDestination] = useState<string>("");
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");
  const [q, setQ] = useState("");
  // Ordenação escolhida pela pessoa (fica no navegador dela).
  const [sortOrder, setSortOrder] = useState<SupportSortOrder>(() => loadSupportSort(SUPPORT_SORT_KEY_GLOBAL));
  const changeSort = (v: SupportSortOrder) => {
    setSortOrder(v);
    saveSupportSort(SUPPORT_SORT_KEY_GLOBAL, v);
  };

  const { data = [], isLoading } = useQuery<Row[]>({
    queryKey: ["support-tickets", "admin-global", status, priority, type, companyId, destination, dateFrom, dateTo],
    queryFn: async () => {
      let query = supabase
        .from("support_tickets")
        .select(
          "id, ticket_number, company_id, destination_code, type, priority, status, title, description, module, first_response_at, resolved_at, created_at, updated_at, requester_user_id, created_by_role, companies(name)",
        )
        .order("created_at", { ascending: false })
        .limit(1000);
      if (status) query = query.eq("status", status);
      if (priority) query = query.eq("priority", priority);
      if (type) query = query.eq("type", type);
      if (companyId) query = query.eq("company_id", companyId);
      if (destination) query = query.eq("destination_code", destination);
      if (dateFrom) query = query.gte("created_at", new Date(dateFrom).toISOString());
      if (dateTo) {
        const end = new Date(dateTo);
        end.setHours(23, 59, 59, 999);
        query = query.lte("created_at", end.toISOString());
      }
      const { data, error } = await query;
      if (error) throw error;
      return (data ?? []) as unknown as Row[];
    },
  });

  const { data: destinations = [] } = useQuery({
    queryKey: supportDestinationsQueryKey,
    queryFn: fetchSupportDestinations,
    staleTime: 5 * 60 * 1000,
  });

  const { data: companies = [] } = useQuery<CompanyRow[]>({
    queryKey: ["support-admin-companies"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("companies")
        .select("id, name, status, created_at")
        .order("name", { ascending: true });
      if (error) throw error;
      return (data ?? []) as CompanyRow[];
    },
  });

  useRealtimeInvalidate({
    channel: "support-admin",
    table: "support_tickets",
    queryClient: qc,
    invalidate: invalidateSupportCache,
  });

  const companyOptions = useMemo(() => companies.map((c) => [c.id, c.name] as const), [companies]);
  const companyNameMap = useMemo(
    () => new Map(companies.map((c) => [c.id, c.name] as const)),
    [companies],
  );


  const companySummary = useMemo(() => {
    const stats = new Map<string, { total: number; open: number; urgent: number; latest: string | null }>();
    for (const t of data) {
      const current = stats.get(t.company_id) ?? { total: 0, open: 0, urgent: 0, latest: null };
      current.total += 1;
      if (!["fechado", "resolvido", "rejeitado"].includes(t.status)) current.open += 1;
      if (t.priority === "urgente" && !["fechado", "resolvido", "rejeitado"].includes(t.status)) {
        current.urgent += 1;
      }
      if (!current.latest || new Date(t.updated_at).getTime() > new Date(current.latest).getTime()) {
        current.latest = t.updated_at;
      }
      stats.set(t.company_id, current);
    }

    return companies
      .map((company) => ({
        ...company,
        ...(stats.get(company.id) ?? { total: 0, open: 0, urgent: 0, latest: null }),
      }))
      .sort((a, b) => {
        if (b.open !== a.open) return b.open - a.open;
        if (b.urgent !== a.urgent) return b.urgent - a.urgent;
        return a.name.localeCompare(b.name);
      });
  }, [companies, data]);

  // SUP-337: nome de quem abriu cada ticket (para mostrar e pesquisar).
  const requesterIds = useMemo(
    () => [...new Set(data.map((t) => t.requester_user_id).filter(Boolean) as string[])].sort(),
    [data],
  );
  const requestersQ = useQuery({
    queryKey: ["support-admin-requesters", requesterIds],
    enabled: requesterIds.length > 0,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const names: Record<string, string> = {};
      // em blocos, para não passar o tamanho máximo do pedido
      for (let i = 0; i < requesterIds.length; i += 200) {
        const { data: rows, error } = await supabase
          .from("profiles")
          .select("id, full_name")
          .in("id", requesterIds.slice(i, i + 200));
        if (error) throw error;
        for (const p of rows ?? []) names[p.id] = (p.full_name ?? "").trim();
      }
      return names;
    },
  });
  const requesterName = (t: Row): string | null => {
    const name = t.requester_user_id ? requestersQ.data?.[t.requester_user_id] : null;
    if (name) return name;
    if (t.created_by_role === "super_admin") return "Suporte OmniBiz";
    return null;
  };

  const filtered = useMemo(() => {
    // SUP-337: número, título, descrição, empresa ou pessoa que abriu (sem acentos).
    const arr = q.trim()
      ? data.filter((t) =>
          ticketMatchesSearch(
            [t.title, t.ticket_number, t.description, t.companies?.name, requesterName(t)],
            q,
          ),
        )
      : data;

    // Ordenação escolhida no seletor "Ordenar" (padrão: mais recentes).
    return sortSupportTickets(arr, sortOrder);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, q, sortOrder, requestersQ.data]);

  const kpis = useMemo(() => {
    const now = Date.now();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayMs = today.getTime();
    const abertos = data.filter((t) => t.status === "aberto").length;
    const urgentes = data.filter(
      (t) => t.priority === "urgente" && !["fechado", "resolvido", "rejeitado"].includes(t.status),
    ).length;
    const emAnalise = data.filter((t) => t.status === "em_analise").length;
    const aguardando = data.filter((t) => t.status === "aguardando_cliente").length;
    const resolvidosHoje = data.filter((t) => t.resolved_at && new Date(t.resolved_at).getTime() >= todayMs).length;
    // Tempo médio de 1ª resposta (min) e resolução (h)
    const respArr = data
      .filter((t) => t.first_response_at)
      .map((t) => (new Date(t.first_response_at!).getTime() - new Date(t.created_at).getTime()) / 60000);
    const resArr = data
      .filter((t) => t.resolved_at)
      .map((t) => (new Date(t.resolved_at!).getTime() - new Date(t.created_at).getTime()) / 3600000);
    const avg = (a: number[]) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
    // Top empresas / módulos
    const empresas = new Map<string, number>();
    const modulos = new Map<string, number>();
    for (const t of data) {
      const name = t.companies?.name ?? "—";
      empresas.set(name, (empresas.get(name) ?? 0) + 1);
      const m = t.module ?? "—";
      modulos.set(m, (modulos.get(m) ?? 0) + 1);
    }
    const topBy = (m: Map<string, number>) =>
      Array.from(m.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3);
    return {
      total: data.length,
      abertos,
      urgentes,
      emAnalise,
      aguardando,
      resolvidosHoje,
      avgResp: avg(respArr),
      avgRes: avg(resArr),
      totalEmpresas: companies.length,
      empresasComTickets: empresas.size,
      topEmpresas: topBy(empresas),
      topModulos: topBy(modulos),
      _now: now,
    };
  }, [companies.length, data]);

  function clearFilters() {
    setStatus("");
    setPriority("");
    setType("");
    setCompanyId("");
    setDestination("");
    setDateFrom("");
    setDateTo("");
    setQ("");
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Central Mestre de Suporte</h1>
          <p className="text-sm text-muted-foreground">
            Controle global da Dinamica Solucao para tickets de todas as empresas clientes, independente da empresa
            ativa.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link to="/app/admin">Empresas</Link>
        </Button>
      </header>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
        {[
          { label: "Total", value: kpis.total, filter: () => clearFilters() },
          { label: "Abertos", value: kpis.abertos, filter: () => setStatus("aberto") },
          {
            label: "Urgentes",
            value: kpis.urgentes,
            tone: "text-red-600 dark:text-red-400",
            filter: () => setPriority("urgente"),
          },
          { label: "Em análise", value: kpis.emAnalise, filter: () => setStatus("em_analise") },
          { label: "Aguardando cliente", value: kpis.aguardando, filter: () => setStatus("aguardando_cliente") },
          { label: "Resolvidos hoje", value: kpis.resolvidosHoje, filter: () => setStatus("resolvido") },
          { label: "Empresas", value: kpis.totalEmpresas, filter: () => clearFilters() },
          { label: "Com tickets", value: kpis.empresasComTickets, filter: () => clearFilters() },
        ].map((k) => (
          <button
            key={k.label}
            type="button"
            onClick={k.filter}
            className="rounded-xl border border-border bg-card p-4 text-left transition-colors hover:border-primary/50"
          >
            <div className="text-xs uppercase tracking-wide text-muted-foreground">{k.label}</div>
            <div className={"mt-1 text-2xl font-semibold " + ((k as any).tone ?? "")}>{k.value}</div>
          </button>
        ))}
      </div>

      <DuplicateClustersPanel companyNames={companyNameMap} />

      <PlatformSupportSettingsCard />

      <section className="rounded-xl border border-border bg-card p-4">

        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold">Empresas clientes</h2>
            <p className="text-xs text-muted-foreground">
              Todas as empresas cadastradas ficam visiveis aqui, inclusive testes e empresas sem ticket.
            </p>
          </div>
          {companyId && (
            <Button variant="ghost" size="sm" onClick={() => setCompanyId("")}>
              <X className="mr-1 h-3 w-3" /> Ver todas
            </Button>
          )}
        </div>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {companySummary.map((company) => (
            <button
              key={company.id}
              type="button"
              onClick={() => setCompanyId(company.id)}
              className={
                "flex items-center justify-between gap-3 rounded-lg border p-3 text-left transition-colors " +
                (companyId === company.id
                  ? "border-primary bg-primary/5"
                  : "border-border bg-background hover:border-primary/50")
              }
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary-ink">
                  <Building2 className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium">{company.name}</div>
                  <div className="text-xs text-muted-foreground">
                    Criada em {new Date(company.created_at).toLocaleDateString("pt-PT")}
                  </div>
                </div>
              </div>
              <div className="shrink-0 text-right text-xs">
                <div className="font-mono font-semibold">
                  {company.open} aberto{company.open !== 1 ? "s" : ""}
                </div>
                <div className="text-muted-foreground">{company.total} total</div>
                {company.urgent > 0 && <div className="text-red-600 dark:text-red-400">{company.urgent} urgente</div>}
              </div>
            </button>
          ))}
          {companySummary.length === 0 && (
            <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground sm:col-span-2 xl:col-span-3">
              Nenhuma empresa cadastrada.
            </div>
          )}
        </div>
      </section>

      <div className="grid gap-3 rounded-xl border border-border bg-muted/30 p-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-border bg-card p-3 text-xs">
          <div className="text-muted-foreground">1ª resposta (média)</div>
          <div className="mt-1 text-lg font-semibold">{kpis.avgResp > 0 ? `${kpis.avgResp.toFixed(0)} min` : "—"}</div>
        </div>
        <div className="rounded-lg border border-border bg-card p-3 text-xs">
          <div className="text-muted-foreground">Resolução (média)</div>
          <div className="mt-1 text-lg font-semibold">{kpis.avgRes > 0 ? `${kpis.avgRes.toFixed(1)} h` : "—"}</div>
        </div>
        <div className="rounded-lg border border-border bg-card p-3 text-xs">
          <div className="text-muted-foreground">Top empresas</div>
          <ul className="mt-1 space-y-0.5">
            {kpis.topEmpresas.length === 0 ? (
              <li className="text-muted-foreground">—</li>
            ) : (
              kpis.topEmpresas.map(([name, n]) => (
                <li key={name} className="flex justify-between gap-2">
                  <span className="truncate">{name}</span>
                  <span className="font-mono text-muted-foreground">{n}</span>
                </li>
              ))
            )}
          </ul>
        </div>
        <div className="rounded-lg border border-border bg-card p-3 text-xs">
          <div className="text-muted-foreground">Top módulos</div>
          <ul className="mt-1 space-y-0.5">
            {kpis.topModulos.length === 0 ? (
              <li className="text-muted-foreground">—</li>
            ) : (
              kpis.topModulos.map(([name, n]) => (
                <li key={name} className="flex justify-between gap-2">
                  <span className="truncate">{name}</span>
                  <span className="font-mono text-muted-foreground">{n}</span>
                </li>
              ))
            )}
          </ul>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar por número, título, descrição, empresa ou pessoa"
          className="max-w-md"
        />
        <Select value={status || "all"} onValueChange={(v) => setStatus(v === "all" ? "" : (v as SupportTicketStatus))}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os status</SelectItem>
            {TICKET_STATUS_LIST.map((s) => (
              <SelectItem key={s} value={s}>
                {TICKET_STATUS_LABEL[s]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={priority || "all"}
          onValueChange={(v) => setPriority(v === "all" ? "" : (v as SupportTicketPriority))}
        >
          <SelectTrigger className="w-48">
            <SelectValue placeholder="Prioridade" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as prioridades</SelectItem>
            {TICKET_PRIORITY_LIST.map((p) => (
              <SelectItem key={p} value={p}>
                {TICKET_PRIORITY_LABEL[p]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={type || "all"} onValueChange={(v) => setType(v === "all" ? "" : (v as SupportTicketType))}>
          <SelectTrigger className="w-44">
            <SelectValue placeholder="Tipo" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os tipos</SelectItem>
            {TICKET_TYPE_LIST.map((t) => (
              <SelectItem key={t} value={t}>
                {TICKET_TYPE_LABEL[t]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={companyId || "all"} onValueChange={(v) => setCompanyId(v === "all" ? "" : v)}>
          <SelectTrigger className="w-52">
            <SelectValue placeholder="Empresa" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as empresas</SelectItem>
            {companyOptions.map(([id, name]) => (
              <SelectItem key={id} value={id}>
                {name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={destination || "all"} onValueChange={(v) => setDestination(v === "all" ? "" : v)}>
          <SelectTrigger className="w-56" aria-label="Destino">
            <SelectValue placeholder="Destino" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os destinos</SelectItem>
            {destinations.map((d) => (
              <SelectItem key={d.code} value={d.code}>
                {d.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={sortOrder} onValueChange={(v) => changeSort(v as SupportSortOrder)}>
          <SelectTrigger className="w-full sm:w-96" aria-label="Ordenar">
            <SelectValue placeholder="Ordenar" />
          </SelectTrigger>
          <SelectContent>
            {SUPPORT_SORT_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          type="date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          className="w-40"
          aria-label="Data inicial"
        />
        <Input
          type="date"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          className="w-40"
          aria-label="Data final"
        />
        {(status || priority || type || companyId || destination || dateFrom || dateTo || q) && (
          <Button variant="ghost" size="sm" onClick={clearFilters}>
            <X className="mr-1 h-3 w-3" /> Limpar
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="text-sm text-muted-foreground">Carregando…</div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
          Nenhum ticket corresponde aos filtros.
        </div>
      ) : (
        <ul className="space-y-2">
          <li className="px-1 text-xs text-muted-foreground">
            {filtered.length} ticket{filtered.length !== 1 ? "s" : ""} - ordenados por{" "}
            {supportSortDescription(sortOrder)}
          </li>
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
                      {TICKET_STATUS_LABEL[t.status]}
                    </span>
                    <span className={"rounded px-1.5 py-0.5 " + TICKET_PRIORITY_TONE[t.priority]}>
                      {TICKET_PRIORITY_LABEL[t.priority]}
                    </span>
                    <span className="text-muted-foreground">
                      {TICKET_TYPE_LABEL[t.type as keyof typeof TICKET_TYPE_LABEL] ?? t.type}
                    </span>
                    <span className="text-muted-foreground">
                      {(DESTINATION_EMOJI[t.destination_code ?? ""] ?? "→") + " "}
                      {destinationLabel(t.destination_code, destinations)}
                    </span>
                    {t.companies?.name && (
                      <span className="rounded bg-secondary px-1.5 py-0.5 text-secondary-foreground">
                        {t.companies.name}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 truncate text-sm font-medium">{t.title}</div>
                  {requesterName(t) && (
                    <div
                      className="mt-0.5 truncate text-xs text-muted-foreground"
                      data-testid="ticket-requester"
                    >
                      Aberto por {requesterName(t)}
                    </div>
                  )}
                </div>
                <div className="flex shrink-0 items-start gap-2 text-xs text-muted-foreground sm:text-right">
                  <MessageCircle className="mt-0.5 h-3.5 w-3.5" />
                  <div className="space-y-0.5">
                    <div title={`Aberto ${new Date(t.created_at).toLocaleString("pt-PT")}`}>
                      Aberto em {new Date(t.created_at).toLocaleString("pt-PT")}
                    </div>
                    <div title={`Atualizado ${new Date(t.updated_at).toLocaleString("pt-PT")}`}>
                      Atualizado em {new Date(t.updated_at).toLocaleString("pt-PT")}
                    </div>
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
