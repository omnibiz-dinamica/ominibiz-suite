import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import {
  documentLabel,
  renewalState,
  type EmployeeDocument,
  type RenewalFields,
} from "@/lib/employee-documents";
import {
  AlertTriangle,
  CalendarClock,
  FileWarning,
  Plane,
  Receipt,
  UserPlus,
  ChevronRight,
  CreditCard,
  FileSignature,
} from "lucide-react";

export const Route = createFileRoute("/app/rh/")({
  component: DashboardRH,
});

type DocRow = {
  key: string;
  profile_id: string;
  full_name: string | null;
  doc_type: string;
  label: string;
  expires_at: string;
  days_left: number;
  renewal?: "pedido" | "enviado" | null;
  renewal_date?: string | null;
};

const DOC_LABEL: Record<string, string> = {
  main_doc: "Documento principal (CC/TR)",
  a1: "A1",
  driver_license: "Carta de condução",
  passport: "Passaporte",
  health_card: "Cartão de saúde",
  occ_health: "Medicina do trabalho",
  contract_renewal: "Renovação de contrato",
};

type ProfileDocs = Record<string, string | null> & { id: string; full_name: string | null };

/**
 * SUP-355: documentos em vigor vêm de employee_documents (inclui Limosa e
 * outros, e o estado da renovação); medicina do trabalho e renovação de
 * contrato continuam na ficha. Sem o SQL do SUP-352/355 usa só a ficha (como antes).
 */
async function loadExpiringDocs(companyId: string): Promise<DocRow[]> {
  const { data: profiles, error } = await supabase
    .from("profiles")
    .select(
      "id, full_name, main_doc_expires_at, a1_expires_at, driver_license_expires_at, passport_expires_at, health_card_expires_at, occ_health_next_at, contract_renewal_date",
    )
    .eq("company_id_primary", companyId);
  if (error) throw error;
  const list = (profiles ?? []) as unknown as ProfileDocs[];
  const names = new Map(list.map((p) => [p.id, p.full_name ?? null]));
  const rows: DocRow[] = [];
  const push = (r: Omit<DocRow, "days_left" | "key"> & { key?: string }) => {
    const d = daysBetween(r.expires_at);
    if (d <= 90) rows.push({ ...r, key: r.key ?? `${r.profile_id}-${r.doc_type}`, days_left: d });
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const docsTable = () => (supabase as any).from("employee_documents");
  const limit = new Date(Date.now() + 91 * 86400000).toLocaleDateString("sv-SE");
  const cols = "id, profile_id, doc_type, doc_label, valid_until";
  let docs = await docsTable()
    .select(`${cols}, renewal_requested_at, submitted_at`)
    .eq("company_id", companyId)
    .eq("status", "ativo")
    .lte("valid_until", limit);
  if (docs.error && /renewal_requested_at|submitted_at/.test(docs.error.message)) {
    docs = await docsTable().select(cols).eq("company_id", companyId).eq("status", "ativo").lte("valid_until", limit);
  }
  const fromProfile: Array<[string, string]> = docs.error
    ? [
        ["main_doc", "main_doc_expires_at"],
        ["a1", "a1_expires_at"],
        ["driver_license", "driver_license_expires_at"],
        ["passport", "passport_expires_at"],
        ["health_card", "health_card_expires_at"],
        ["occ_health", "occ_health_next_at"],
        ["contract_renewal", "contract_renewal_date"],
      ]
    : [
        ["occ_health", "occ_health_next_at"],
        ["contract_renewal", "contract_renewal_date"],
      ];
  if (!docs.error) {
    for (const d of (docs.data ?? []) as Array<EmployeeDocument & RenewalFields & { profile_id: string }>) {
      if (!d.valid_until) continue;
      const renewal = renewalState({ ...d, status: "ativo" });
      push({
        key: d.id,
        profile_id: d.profile_id,
        full_name: names.get(d.profile_id) ?? null,
        doc_type: d.doc_type,
        label: documentLabel(d),
        expires_at: d.valid_until,
        renewal,
        renewal_date:
          renewal === "enviado" ? (d.submitted_at ?? "").slice(0, 10) : renewal === "pedido" ? d.renewal_requested_at : null,
      });
    }
  }
  for (const p of list) {
    for (const [docType, col] of fromProfile) {
      const exp = p[col];
      if (!exp) continue;
      push({ profile_id: p.id, full_name: p.full_name, doc_type: docType, label: DOC_LABEL[docType] ?? docType, expires_at: exp });
    }
  }
  return rows.sort((a, b) => a.days_left - b.days_left);
}

function daysBetween(iso: string) {
  const ms = new Date(iso + "T00:00:00").getTime() - Date.now();
  return Math.ceil(ms / 86400000);
}

function DashboardRH() {
  const { currentCompanyId, initialized } = useAuth();
  const enabled = initialized && !!currentCompanyId;

  const { data: docs } = useQuery({
    queryKey: ["rh-docs", currentCompanyId],
    enabled,
    queryFn: () => loadExpiringDocs(currentCompanyId!),
  });

  const { data: vacationsPending } = useQuery({
    queryKey: ["rh-vac", currentCompanyId],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("vacation_requests")
        .select("id, user_id, start_date, end_date, status")
        .eq("company_id", currentCompanyId!)
        .in("status", ["pendente", "pendente_confirmacao"])
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: payslipsPending } = useQuery({
    queryKey: ["rh-pay", currentCompanyId],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("payslips")
        .select("id, employee_name_detected, period_month, period_year, status")
        .eq("company_id", currentCompanyId!)
        .in("status", ["unassigned", "failed"])
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: invitesPending } = useQuery({
    queryKey: ["rh-inv", currentCompanyId],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("invites")
        .select("id, email, role, expires_at")
        .eq("company_id", currentCompanyId!)
        .eq("status", "pending")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: expensesPending } = useQuery({
    queryKey: ["rh-exp", currentCompanyId],
    enabled,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("employee_expenses")
        .select("id, user_id, expense_date, amount, reason, status")
        .eq("company_id", currentCompanyId!)
        .eq("status", "pendente")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Array<{ id: string; user_id: string; expense_date: string; amount: number; reason: string; status: string }>;
    },
  });

  if (!currentCompanyId) {
    return (
      <div className="rounded-2xl border border-warning/40 bg-warning/10 p-5">
        Selecione uma empresa operacional para ver o Dashboard RH.
      </div>
    );
  }

  const docs90 = docs ?? [];
  const docsCritical = docs90.filter((d) => d.days_left <= 30).length;
  const renewals = docs90.filter((d) => d.doc_type === "contract_renewal");
  const totalActions =
    (vacationsPending?.length ?? 0) +
    docs90.length +
    (payslipsPending?.length ?? 0) +
    (invitesPending?.length ?? 0) +
    (expensesPending?.length ?? 0);

  const summary = [
    {
      label: "Férias pendentes",
      value: vacationsPending?.length ?? 0,
      icon: Plane,
      tone: "text-info",
      to: "/app/ferias",
    },
    {
      label: "Documentos a vencer",
      value: docs90.length,
      icon: FileWarning,
      tone: docsCritical ? "text-destructive" : "text-warning",
      to: "/app/equipe",
    },
    {
      label: "Renovações de contrato",
      value: renewals.length,
      icon: FileSignature,
      tone: renewals.some((d) => d.days_left <= 30) ? "text-destructive" : "text-warning",
      to: "/app/equipe",
    },
    {
      label: "Despesas pendentes",
      value: expensesPending?.length ?? 0,
      icon: CreditCard,
      tone: "text-warning",
      to: "/app/despesas",
    },
    {
      label: "Recibos pendentes",
      value: payslipsPending?.length ?? 0,
      icon: Receipt,
      tone: "text-primary-ink",
      to: "/app/rh/recibos",
    },
    {
      label: "Convites em aberto",
      value: invitesPending?.length ?? 0,
      icon: UserPlus,
      tone: "text-success",
      to: "/app/equipe",
    },
  ] as const;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight">Dashboard RH</h1>
        <p className="mt-1 text-muted-foreground">
          {totalActions} ação(ões) pendente(s) consolidada(s).
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {summary.map((c) => (
          <Link
            key={c.label}
            to={c.to}
            className="rounded-2xl border border-border bg-card p-5 transition hover:border-primary"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">{c.label}</span>
              <c.icon className={`h-4 w-4 ${c.tone}`} />
            </div>
            <div className="mt-3 font-display text-3xl font-semibold">{c.value}</div>
          </Link>
        ))}
      </div>

      <section className="rounded-2xl border border-border bg-card p-6">
        <header className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CalendarClock className="h-5 w-5 text-warning" />
            <h2 className="font-display text-lg font-semibold">
              Documentos próximos do vencimento
            </h2>
          </div>
          <span className="text-xs text-muted-foreground">≤ 90 dias</span>
        </header>
        {docs90.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            Nenhum documento próximo do vencimento.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {docs90.slice(0, 10).map((d) => (
              <li key={d.key} className="flex items-center justify-between gap-2 py-3">
                <div>
                  <div className="text-sm font-medium">{d.full_name ?? "—"}</div>
                  <div className="text-xs text-muted-foreground">
                    {d.label} ·{" "}
                    {new Date(d.expires_at + "T00:00:00").toLocaleDateString("pt-PT")}
                  </div>
                  {d.renewal && d.renewal_date && (
                    <div className={`text-xs ${d.renewal === "enviado" ? "text-emerald-700" : "text-amber-800"}`}>
                      {d.renewal === "enviado" ? "Documento enviado em " : "Renovação pedida em "}
                      {new Date(d.renewal_date + "T00:00:00").toLocaleDateString("pt-PT")}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs ${
                      d.days_left <= 30
                        ? "bg-destructive/10 text-destructive"
                        : d.days_left <= 60
                        ? "bg-warning/10 text-warning"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {d.days_left < 0 ? "vencido" : d.days_left === 0 ? "hoje" : `${d.days_left}d`}
                  </span>
                  <Link
                    to="/app/equipe"
                    search={{ employee: d.profile_id, tab: "docs" }}
                    className="text-xs text-primary-ink hover:underline inline-flex items-center"
                  >
                    abrir <ChevronRight className="h-3 w-3" />
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-border bg-card p-6">
        <header className="mb-4 flex items-center gap-2">
          <AlertTriangle className="h-5 w-5 text-primary-ink" />
          <h2 className="font-display text-lg font-semibold">Ações RH pendentes</h2>
        </header>
        <div className="grid gap-6 md:grid-cols-2">
          <PendingList
            title="Férias"
            to="/app/ferias"
            empty="Sem férias pendentes."
            items={(vacationsPending ?? []).slice(0, 5).map((v) => ({
              key: v.id,
              primary: `${new Date(v.start_date + "T00:00:00").toLocaleDateString("pt-PT")} → ${new Date(
                v.end_date + "T00:00:00",
              ).toLocaleDateString("pt-PT")}`,
              secondary: v.status,
            }))}
          />
          <PendingList
            title="Despesas"
            to="/app/despesas"
            empty="Sem despesas pendentes."
            items={(expensesPending ?? []).slice(0, 5).map((d) => ({
              key: d.id,
              primary: `${d.amount.toFixed(2)}€ · ${d.reason}`,
              secondary: new Date(d.expense_date + "T00:00:00").toLocaleDateString("pt-PT"),
            }))}
          />
          <PendingList
            title="Recibos"
            to="/app/rh/recibos"
            empty="Sem recibos pendentes."
            items={(payslipsPending ?? []).slice(0, 5).map((p) => ({
              key: p.id,
              primary: p.employee_name_detected ?? "Recibo não atribuído",
              secondary: `${p.period_month ?? "?"}/${p.period_year ?? "?"} · ${p.status}`,
            }))}
          />
          <PendingList
            title="Convites"
            to="/app/equipe"
            empty="Sem convites em aberto."
            items={(invitesPending ?? []).slice(0, 5).map((i) => ({
              key: i.id,
              primary: i.email,
              secondary: `${i.role} · expira ${new Date(i.expires_at).toLocaleDateString("pt-PT")}`,
            }))}
          />
          <PendingList
            title="Documentos"
            to="/app/equipe"
            empty="Sem documentos a vencer."
            items={docs90.slice(0, 5).map((d) => ({
              key: `${d.profile_id}-${d.doc_type}`,
              primary: d.full_name ?? "—",
              secondary: `${DOC_LABEL[d.doc_type] ?? d.doc_type} · ${
                d.days_left <= 0 ? "vencido" : `${d.days_left} dias`
              }`,
            }))}
          />
        </div>
      </section>
    </div>
  );
}

function PendingList({
  title,
  to,
  empty,
  items,
}: {
  title: string;
  to: string;
  empty: string;
  items: Array<{ key: string; primary: string; secondary: string }>;
}) {
  return (
    <div className="rounded-xl border border-border/60 bg-background/50 p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold">{title}</h3>
        <Link to={to} className="text-xs text-primary-ink hover:underline inline-flex items-center">
          ver tudo <ChevronRight className="h-3 w-3" />
        </Link>
      </div>
      {items.length === 0 ? (
        <p className="py-3 text-center text-xs text-muted-foreground">{empty}</p>
      ) : (
        <ul className="divide-y divide-border">
          {items.map((it) => (
            <li key={it.key} className="py-2">
              <div className="text-sm">{it.primary}</div>
              <div className="text-xs text-muted-foreground">{it.secondary}</div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}