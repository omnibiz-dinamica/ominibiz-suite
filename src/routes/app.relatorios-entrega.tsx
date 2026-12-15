/**
 * OmniBiz · Relatórios de entrega (15/12/2026).
 * Página da gestão com todas as fotos antes/depois, separadas por cliente,
 * com quem fez a tarefa, o supervisor e o estado. Usa a tabela
 * task_delivery_reports e o bucket privado task-delivery já existentes:
 * as permissões (RLS) continuam no banco; aqui só se lê.
 */
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Eye,
  FileDown,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { RoleGuard } from "@/components/RoleGuard";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, ModalBody, ModalHeader } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { tr } from "@/i18n";
import { useCompanyTimeZone } from "@/lib/company-time";
import { MONTH_LABELS } from "@/lib/timesheet";
import { DeliveryReportDialog } from "@/components/tasks/DeliveryReportDialog";
import { openDeliveryPdf, signedUrls } from "@/lib/tasks/delivery-report-api";
import { deliveryNumberLabel, type DeliveryReport } from "@/lib/tasks/delivery-report";
import {
  buildGallery,
  filterGallery,
  galleryCounts,
  groupGalleryByClient,
  monthRange,
  thumbnailPaths,
  type GalleryEntry,
  type GalleryState,
  type GalleryTask,
} from "@/lib/tasks/delivery-gallery";

type Search = { cliente?: string };

export const Route = createFileRoute("/app/relatorios-entrega")({
  validateSearch: (s: Record<string, unknown>): Search =>
    typeof s.cliente === "string" && s.cliente ? { cliente: s.cliente } : {},
  component: Page,
});

function Page() {
  return (
    <RoleGuard allow={["manager", "owner", "super_admin"]}>
      <DeliveryReportsPage />
    </RoleGuard>
  );
}

const CHUNK = 150;

async function fetchGalleryData(companyId: string, from: string, to: string) {
  // Margem de 1 dia: o dia da tarefa é a data UTC de scheduled_for (ou recurrence_date).
  const start = new Date(`${from}T00:00:00Z`);
  start.setUTCDate(start.getUTCDate() - 1);
  const end = new Date(`${to}T00:00:00Z`);
  end.setUTCDate(end.getUTCDate() + 2);

  const tasks: GalleryTask[] = [];
  for (let page = 0; page < 20; page++) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (supabase.from("tasks") as any)
      .select(
        "id,title,status,scheduled_for,recurrence_date,completed_at,assigned_to,task_group_id,client_id,delivery_report_required,client:clients(id,name,delivery_report_required)",
      )
      .eq("company_id", companyId)
      .is("deleted_at", null)
      .gte("scheduled_for", start.toISOString())
      .lt("scheduled_for", end.toISOString())
      .order("scheduled_for", { ascending: true })
      .range(page * 1000, page * 1000 + 999);
    if (error) throw error;
    tasks.push(...((data ?? []) as GalleryTask[]));
    if ((data ?? []).length < 1000) break;
  }

  const reports: DeliveryReport[] = [];
  const ids = tasks.map((t) => t.id);
  for (let i = 0; i < ids.length; i += CHUNK) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (supabase.from("task_delivery_reports" as never) as any)
      .select("*")
      .eq("company_id", companyId)
      .in("task_id", ids.slice(i, i + CHUNK));
    if (error) throw error;
    reports.push(...((data ?? []) as DeliveryReport[]));
  }

  const peopleIds = Array.from(new Set(tasks.map((t) => t.assigned_to).filter((x): x is string => !!x)));
  const names: Record<string, string> = {};
  for (let i = 0; i < peopleIds.length; i += CHUNK) {
    const { data, error } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", peopleIds.slice(i, i + CHUNK));
    if (error) throw error;
    for (const p of (data ?? []) as { id: string; full_name: string | null }[]) names[p.id] = p.full_name ?? "";
  }
  return { tasks, reports, names };
}

function DeliveryReportsPage() {
  const { currentCompanyId } = useAuth();
  const { cliente } = Route.useSearch();
  const tz = useCompanyTimeZone();
  const qc = useQueryClient();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [clientId, setClientId] = useState<string>(cliente ?? "all");
  const [employeeId, setEmployeeId] = useState<string>("all");
  const [state, setState] = useState<GalleryState | "all">("all");
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  const [viewing, setViewing] = useState<GalleryEntry | null>(null);
  const [lightbox, setLightbox] = useState<{ paths: string[]; index: number; title: string } | null>(null);

  const { from, to } = monthRange(year, month);
  const key = ["delivery-gallery", currentCompanyId, from, to] as const;
  const q = useQuery({
    queryKey: key,
    enabled: !!currentCompanyId,
    queryFn: () => fetchGalleryData(currentCompanyId!, from, to),
  });

  const all = useMemo(
    () => (q.data ? buildGallery({ tasks: q.data.tasks, reports: q.data.reports, from, to }) : []),
    [q.data, from, to],
  );
  const nameOf = (id: string | null | undefined) => (id ? q.data?.names[id]?.trim() || "—" : "—");

  const clientOptions = useMemo(() => {
    const m = new Map<string, string>();
    for (const e of all) m.set(e.clientId, e.clientName);
    if (cliente && !m.has(cliente)) m.set(cliente, tr("Cliente selecionado"));
    return Array.from(m.entries()).sort((a, b) => a[1].localeCompare(b[1], "pt"));
  }, [all, cliente]);
  const employeeOptions = useMemo(() => {
    const ids = new Set<string>();
    for (const e of all) {
      if (e.employeeId) ids.add(e.employeeId);
      e.colleagueIds.forEach((c) => ids.add(c));
    }
    return Array.from(ids)
      .map((id) => [id, nameOf(id)] as const)
      .sort((a, b) => a[1].localeCompare(b[1], "pt"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, q.data]);

  const visible = useMemo(() => filterGallery(all, { clientId, employeeId, state }), [all, clientId, employeeId, state]);
  const groups = useMemo(() => groupGalleryByClient(visible), [visible]);
  const counts = useMemo(() => galleryCounts(filterGallery(all, { clientId, employeeId })), [all, clientId, employeeId]);

  const years = [now.getFullYear() - 1, now.getFullYear()];
  const fmtDay = (d: string) =>
    new Intl.DateTimeFormat(undefined, { weekday: "short", day: "2-digit", month: "2-digit", timeZone: "UTC" }).format(
      new Date(`${d}T12:00:00Z`),
    );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight">{tr("Relatórios de entrega")}</h1>
          <p className="mt-1 text-muted-foreground">
            {tr("Fotos antes e depois de cada serviço, separadas por cliente, com quem fez a tarefa.")}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void q.refetch()} disabled={q.isFetching}>
          <RefreshCw className={cn("mr-2 h-4 w-4", q.isFetching && "animate-spin")} /> {tr("Atualizar")}
        </Button>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        <Select value={String(month)} onValueChange={(v) => setMonth(Number(v))}>
          <SelectTrigger aria-label={tr("Mês")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {MONTH_LABELS.map((label, i) => (
              <SelectItem key={i} value={String(i + 1)}>
                {tr(label)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={String(year)} onValueChange={(v) => setYear(Number(v))}>
          <SelectTrigger aria-label={tr("Ano")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {years.map((y) => (
              <SelectItem key={y} value={String(y)}>
                {y}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={clientId} onValueChange={setClientId}>
          <SelectTrigger aria-label={tr("Cliente")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{tr("Todos os clientes")}</SelectItem>
            {clientOptions.map(([id, name]) => (
              <SelectItem key={id} value={id}>
                {name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={employeeId} onValueChange={setEmployeeId}>
          <SelectTrigger aria-label={tr("Funcionário")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{tr("Todos os funcionários")}</SelectItem>
            {employeeOptions.map(([id, name]) => (
              <SelectItem key={id} value={id}>
                {name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={state} onValueChange={(v) => setState(v as GalleryState | "all")}>
          <SelectTrigger aria-label={tr("Estado")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{tr("Todos os estados")}</SelectItem>
            <SelectItem value="enviado">{tr("Enviado")}</SelectItem>
            <SelectItem value="rascunho">{tr("Rascunho")}</SelectItem>
            <SelectItem value="por_fazer">{tr("Por fazer")}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {q.data && (
        <div className="flex flex-wrap gap-2 text-sm">
          <CountChip label={tr("Enviado")} n={counts.enviado} tone="ok" onClick={() => setState("enviado")} />
          <CountChip label={tr("Rascunho")} n={counts.rascunho} tone="warn" onClick={() => setState("rascunho")} />
          <CountChip label={tr("Por fazer")} n={counts.por_fazer} tone="alert" onClick={() => setState("por_fazer")} />
        </div>
      )}

      {q.isLoading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl border border-border bg-muted/40" />
          ))}
        </div>
      ) : q.isError ? (
        <div className="rounded-2xl border border-destructive/40 bg-destructive/5 p-6 text-center">
          <AlertTriangle className="mx-auto h-6 w-6 text-destructive" />
          <p className="mt-2 text-sm">{tr("Não foi possível carregar os relatórios.")}</p>
          <p className="mt-1 text-xs text-muted-foreground">{(q.error as Error)?.message}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => void q.refetch()}>
            {tr("Tentar de novo")}
          </Button>
        </div>
      ) : groups.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card p-10 text-center">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-muted text-muted-foreground">
            <Camera className="h-6 w-6" />
          </div>
          <h2 className="mt-4 font-display text-xl font-semibold">{tr("Sem relatórios neste período")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {tr("Os relatórios aparecem aqui quando os funcionários os preenchem nas tarefas que pedem relatório.")}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {groups.map((g) => {
            const isClosed = closed[g.clientId] ?? false;
            return (
              <section key={g.clientId} className="rounded-2xl border border-border bg-card">
                <button
                  type="button"
                  className="flex w-full items-center justify-between gap-3 p-4 text-left"
                  onClick={() => setClosed((c) => ({ ...c, [g.clientId]: !isClosed }))}
                  aria-expanded={!isClosed}
                >
                  <span className="min-w-0">
                    <span className="block break-words font-medium">{g.clientName}</span>
                    <span className="block text-xs text-muted-foreground">
                      {tr("{{count}} registo(s)", { count: g.entries.length })}
                    </span>
                  </span>
                  <ChevronDown className={cn("h-5 w-5 shrink-0 transition-transform", isClosed && "-rotate-90")} />
                </button>
                {!isClosed && (
                  <ul className="grid gap-3 border-t border-border p-3 sm:grid-cols-2 xl:grid-cols-3">
                    {g.entries.map((e) => (
                      <EntryCard
                        key={e.key}
                        entry={e}
                        dayLabel={fmtDay(e.day)}
                        nameOf={nameOf}
                        onView={() => setViewing(e)}
                        onPhoto={(paths, index) =>
                          setLightbox({ paths, index, title: `${e.clientName} · ${fmtDay(e.day)}` })
                        }
                      />
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}

      {viewing && currentCompanyId && (
        <DeliveryReportDialog
          open
          onOpenChange={(v) => {
            if (!v) {
              setViewing(null);
              void qc.invalidateQueries({ queryKey: key });
            }
          }}
          taskId={viewing.task.id}
          companyId={currentCompanyId}
          clientName={viewing.clientName}
          employeeName={nameOf(viewing.employeeId)}
          timeZone={tz}
          canFill={false}
          isManager
        />
      )}

      {lightbox && <Lightbox {...lightbox} onClose={() => setLightbox(null)} onIndex={(i) => setLightbox({ ...lightbox, index: i })} />}

      <p className="text-xs text-muted-foreground">
        {tr("Também pode abrir as fotos de um cliente a partir da lista de")}{" "}
        <Link to="/app/clientes" className="underline">
          {tr("Clientes")}
        </Link>
        .
      </p>
    </div>
  );
}

function CountChip({ label, n, tone, onClick }: { label: string; n: number; tone: "ok" | "warn" | "alert"; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-2 rounded-full border px-3 py-1",
        tone === "ok" && "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300",
        tone === "warn" && "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300",
        tone === "alert" && "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300",
      )}
    >
      {label}
      <span className="font-semibold">{n}</span>
    </button>
  );
}

function StateBadge({ state }: { state: GalleryState }) {
  const label = state === "enviado" ? tr("Enviado") : state === "rascunho" ? tr("Rascunho") : tr("Por fazer");
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium",
        state === "enviado" && "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
        state === "rascunho" && "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
        state === "por_fazer" && "bg-rose-100 text-rose-800 dark:bg-rose-500/15 dark:text-rose-300",
      )}
    >
      {state === "enviado" ? <CheckCircle2 className="h-3 w-3" /> : <ClipboardCheck className="h-3 w-3" />}
      {label}
    </span>
  );
}

function EntryCard({
  entry,
  dayLabel,
  nameOf,
  onView,
  onPhoto,
}: {
  entry: GalleryEntry;
  dayLabel: string;
  nameOf: (id: string | null | undefined) => string;
  onView: () => void;
  onPhoto: (paths: string[], index: number) => void;
}) {
  const r = entry.report;
  const thumbs = thumbnailPaths(r);
  const allPaths = [...(r?.before_paths ?? []), ...(r?.after_paths ?? [])];
  const wanted = [...thumbs.before, ...thumbs.after];
  const urls = useQuery({
    queryKey: ["delivery-thumbs", r?.id, wanted.join(",")],
    enabled: wanted.length > 0,
    staleTime: 20 * 60_000,
    queryFn: () => signedUrls(wanted, 60 * 30),
  });
  const [pdfBusy, setPdfBusy] = useState(false);

  const colleagues = entry.colleagueIds.map(nameOf).filter((n) => n !== "—");

  return (
    <li
      className={cn(
        "flex flex-col gap-3 rounded-xl border bg-background p-3",
        entry.state === "por_fazer" ? "border-rose-300 dark:border-rose-500/40" : "border-border",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 text-sm">
          <div className="font-medium capitalize">{dayLabel}</div>
          {r?.report_number != null && (
            <div className="text-xs text-muted-foreground">
              {tr("N.º do relatório")} {deliveryNumberLabel(r.report_number)}
            </div>
          )}
        </div>
        <StateBadge state={entry.state} />
      </div>

      <dl className="grid gap-1 text-xs">
        {entry.state !== "por_fazer" ? (
          <>
            <Row label={tr("Funcionário")} value={nameOf(entry.employeeId)} />
            {colleagues.length > 0 && <Row label={tr("Colegas")} value={colleagues.join(", ")} />}
            <Row label={tr("Supervisor")} value={r?.supervisor_name?.trim() || "—"} />
          </>
        ) : (
          <>
            <Row label={tr("Equipa")} value={colleagues.join(", ") || "—"} />
            <p className="text-rose-700 dark:text-rose-300">{tr("Tarefa concluída sem relatório enviado.")}</p>
          </>
        )}
      </dl>

      {r && (
        <div className="grid grid-cols-2 gap-2">
          {(["before", "after"] as const).map((side) => {
            const list = thumbs[side];
            const total = side === "before" ? (r.before_paths ?? []).length : (r.after_paths ?? []).length;
            const offset = side === "before" ? 0 : (r.before_paths ?? []).length;
            return (
              <div key={side}>
                <div className="mb-1 text-[11px] font-medium text-muted-foreground">
                  {side === "before" ? tr("Antes") : tr("Depois")} ({total})
                </div>
                <div className="grid grid-cols-2 gap-1">
                  {list.length === 0 ? (
                    <div className="col-span-2 grid h-16 place-items-center rounded-md bg-muted text-[11px] text-muted-foreground">
                      {tr("Sem fotos")}
                    </div>
                  ) : (
                    list.map((p, i) => (
                      <button
                        key={p}
                        type="button"
                        className="aspect-square overflow-hidden rounded-md bg-muted"
                        onClick={() => onPhoto(allPaths, offset + i)}
                        aria-label={tr("Ampliar foto")}
                      >
                        {urls.data?.[p] ? (
                          <img src={urls.data[p]} alt="" loading="lazy" className="h-full w-full object-cover" />
                        ) : (
                          <span className="grid h-full w-full place-items-center">
                            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                          </span>
                        )}
                      </button>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {r && (
        <div className="mt-auto flex flex-wrap gap-2">
          <Button size="sm" variant="outline" className="h-9 flex-1" onClick={onView}>
            <Eye className="mr-1.5 h-4 w-4" /> {tr("Ver")}
          </Button>
          {r.pdf_path && (
            <Button
              size="sm"
              variant="outline"
              className="h-9 flex-1"
              disabled={pdfBusy}
              onClick={async () => {
                setPdfBusy(true);
                try {
                  await openDeliveryPdf(r, entry.clientName);
                } catch {
                  toast.error(tr("Não foi possível abrir o relatório."));
                } finally {
                  setPdfBusy(false);
                }
              }}
            >
              {pdfBusy ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <FileDown className="mr-1.5 h-4 w-4" />}
              PDF
            </Button>
          )}
        </div>
      )}
    </li>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-1.5">
      <dt className="shrink-0 text-muted-foreground">{label}:</dt>
      <dd className="min-w-0 break-words">{value}</dd>
    </div>
  );
}

function Lightbox({
  paths,
  index,
  title,
  onClose,
  onIndex,
}: {
  paths: string[];
  index: number;
  title: string;
  onClose: () => void;
  onIndex: (i: number) => void;
}) {
  const path = paths[index];
  const url = useQuery({
    queryKey: ["delivery-photo", path],
    enabled: !!path,
    staleTime: 20 * 60_000,
    queryFn: async () => (await signedUrls([path], 60 * 30))[path] ?? null,
  });
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent size="xl">
        <ModalHeader icon={Camera} title={title} description={`${index + 1} / ${paths.length}`} />
        <ModalBody>
          <div className="relative grid min-h-[50vh] place-items-center rounded-lg bg-muted">
            {url.data ? (
              <img src={url.data} alt="" className="max-h-[70vh] w-auto max-w-full rounded-lg object-contain" />
            ) : (
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            )}
            {paths.length > 1 && (
              <>
                <Button
                  size="icon"
                  variant="secondary"
                  className="absolute left-2 top-1/2 -translate-y-1/2"
                  onClick={() => onIndex((index - 1 + paths.length) % paths.length)}
                  aria-label={tr("Anterior")}
                >
                  <ChevronLeft className="h-5 w-5" />
                </Button>
                <Button
                  size="icon"
                  variant="secondary"
                  className="absolute right-2 top-1/2 -translate-y-1/2"
                  onClick={() => onIndex((index + 1) % paths.length)}
                  aria-label={tr("Seguinte")}
                >
                  <ChevronRight className="h-5 w-5" />
                </Button>
              </>
            )}
          </div>
        </ModalBody>
      </DialogContent>
    </Dialog>
  );
}
