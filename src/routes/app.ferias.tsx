import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useFormDraft } from "@/lib/form-draft";
import { DraftNotice } from "@/components/form-draft/DraftNotice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { RecordHistoryMenu } from "@/components/history/RecordHistoryMenu";
import {
  Calendar as CalendarIcon,
  Check,
  X as XIcon,
  Plus,
  Plane,
  FileSpreadsheet,
  FileText,
  Pencil,
  Send,
} from "lucide-react";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, ModalBody, ModalFooter, ModalHeader } from "@/components/ui/dialog";
import { EmployeePicker } from "@/components/common/EmployeePicker";
import { Switch } from "@/components/ui/switch";
import { sendTransactionalEmail } from "@/lib/email/send";
import { exportToExcel, exportToPdf } from "@/lib/exports";
import { VacationYearSummary } from "@/components/ferias/VacationYearSummary";
import { buildAppUrl } from "@/lib/app-url";
import { CancelVacationDialog, type VacationCancelTarget } from "@/components/ferias/CancelVacationDialog";
import { tr } from "@/i18n";

const FOCUS_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Aberto por notificação: ?vacation=<pedido>&employee=<funcionário> (só UUIDs válidos). */
interface FeriasSearch {
  vacation?: string;
  employee?: string;
}

export const Route = createFileRoute("/app/ferias")({
  validateSearch: (raw: Record<string, unknown>): FeriasSearch => ({
    vacation: typeof raw.vacation === "string" && FOCUS_UUID.test(raw.vacation) ? raw.vacation : undefined,
    employee: typeof raw.employee === "string" && FOCUS_UUID.test(raw.employee) ? raw.employee : undefined,
  }),
  component: FeriasPage,
});

type VacationStatus =
  "pendente" | "aguardando_aprovacao" | "pendente_confirmacao" | "aprovado" | "rejeitado" | "cancelado";
const MONTH_NAMES_PT = [
  "JANEIRO",
  "FEVEREIRO",
  "MARÇO",
  "ABRIL",
  "MAIO",
  "JUNHO",
  "JULHO",
  "AGOSTO",
  "SETEMBRO",
  "OUTUBRO",
  "NOVEMBRO",
  "DEZEMBRO",
];

/** Faixa de agrupamento das férias aprovadas, como na planilha: "FÉRIAS DEZEMBRO A JANEIRO 2026/2027". */
function vacationMonthGroupLabel(start: string, end: string): string {
  const s = MONTH_NAMES_PT[Number(start.slice(5, 7)) - 1] ?? "";
  const e = MONTH_NAMES_PT[Number(end.slice(5, 7)) - 1] ?? "";
  const sy = start.slice(0, 4);
  const ey = end.slice(0, 4);
  if (start.slice(0, 7) === end.slice(0, 7)) return `FÉRIAS ${s} ${sy}`;
  return sy === ey ? `FÉRIAS ${s} A ${e} ${sy}` : `FÉRIAS ${s} ${sy} A ${e} ${ey}`;
}

/** Data e hora em que o pedido de férias foi lançado (hora local do aparelho). */
function fmtRequestedAt(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

type VacationRow = {
  id: string;
  company_id: string;
  user_id: string;
  start_date: string;
  end_date: string;
  note: string | null;
  status: VacationStatus;
  decision_reason: string | null;
  decided_at: string | null;
  created_at: string;
  work_location: string | null;
  prior_validation: boolean;
  validated_by: string | null;
  assigned_approver_id: string | null;
  forwarded_by: string | null;
  forwarded_at: string | null;
};

const STATUS_TONE: Record<VacationStatus, string> = {
  pendente: "bg-warning/15 text-warning-foreground",
  pendente_confirmacao: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  aguardando_aprovacao: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  aprovado: "bg-success/15 text-success",
  rejeitado: "bg-destructive/15 text-destructive",
  cancelado: "bg-muted text-muted-foreground",
};

const STATUS_LABEL: Record<VacationStatus, string> = {
  pendente: "pendente",
  pendente_confirmacao: "pendente de confirmação",
  aguardando_aprovacao: "aguardando",
  aprovado: "aprovado",
  rejeitado: "rejeitado",
  cancelado: "cancelado",
};

const fmt = (d: string) => {
  const [y, m, day] = d.split("-");
  return `${day}/${m}/${y}`;
};

/** Inclusive day count between two ISO dates (YYYY-MM-DD). */
const daysBetween = (start: string, end: string): number => {
  const s = new Date(start + "T00:00:00Z").getTime();
  const e = new Date(end + "T00:00:00Z").getTime();
  if (Number.isNaN(s) || Number.isNaN(e)) return 0;
  return Math.max(0, Math.round((e - s) / 86400000)) + 1;
};

/** Business days (Mon-Fri) inclusive between two ISO dates. */
const businessDaysBetween = (start: string, end: string): number => {
  const s = new Date(start + "T00:00:00Z");
  const e = new Date(end + "T00:00:00Z");
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return 0;
  let count = 0;
  const cur = new Date(s);
  while (cur.getTime() <= e.getTime()) {
    const dow = cur.getUTCDay();
    if (dow !== 0 && dow !== 6) count++;
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return count;
};

function FeriasPage() {
  const { user, currentCompanyId, effectiveRole, isManager, isSuperAdmin, isOwner } = useAuth();
  const qc = useQueryClient();
  const isEmployee = effectiveRole === "employee";

  const { data: myProfile } = useQuery({
    queryKey: ["my-op-profile", user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data } = await supabase
        .from("profiles")
        .select("work_location, job_title, sector")
        .eq("id", user!.id)
        .maybeSingle();
      return data ?? null;
    },
  });

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ["vacations", currentCompanyId, effectiveRole, user?.id],
    enabled: !!user?.id && !!currentCompanyId,
    queryFn: async () => {
      let q = supabase.from("vacation_requests").select("*").order("start_date", { ascending: false });
      if (currentCompanyId) q = q.eq("company_id", currentCompanyId);
      if (isEmployee) q = q.eq("user_id", user!.id);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as unknown as VacationRow[];
    },
  });

  // Names for manager view
  const userIds = useMemo(
    () =>
      Array.from(
        new Set(rows.flatMap((r) => [r.user_id, r.assigned_approver_id, r.forwarded_by].filter(Boolean) as string[])),
      ),
    [rows],
  );
  const { data: names = {} } = useQuery({
    queryKey: ["vac-profiles", userIds.join(",")],
    enabled: userIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("id, full_name, job_title").in("id", userIds);
      if (error) throw error;
      return Object.fromEntries(
        (data ?? []).map((p: any) => [p.id, { name: p.full_name ?? "Usuário", jobTitle: p.job_title ?? null }]),
      ) as Record<string, { name: string; jobTitle: string | null }>;
    },
  });

  // Company members (for manager-create selector)
  const { data: members = [] } = useQuery({
    queryKey: ["vac-company-members", currentCompanyId],
    enabled: !!currentCompanyId && isManager,
    queryFn: async () => {
      const { data: roles } = await supabase.from("user_roles").select("user_id").eq("company_id", currentCompanyId!);
      const ids = Array.from(new Set((roles ?? []).map((r) => r.user_id)));
      if (ids.length === 0) return [] as { id: string; name: string; jobTitle: string | null }[];
      const { data: profs } = await supabase.from("profiles").select("id, full_name, job_title").in("id", ids);
      return (profs ?? []).map((p: any) => ({
        id: p.id,
        name: p.full_name ?? "Usuário",
        jobTitle: p.job_title ?? null,
      }));
    },
  });

  // Only active manager/owner memberships from the current company are eligible.
  const { data: approvers = [] } = useQuery({
    queryKey: ["vacation-approvers", currentCompanyId],
    enabled: !!currentCompanyId && isManager,
    queryFn: async () => {
      const { data: roles, error: rolesError } = await supabase
        .from("user_roles")
        .select("user_id, role")
        .eq("company_id", currentCompanyId!)
        .in("role", ["manager", "owner"]);
      if (rolesError) throw rolesError;
      const ids = Array.from(new Set((roles ?? []).map((r) => r.user_id).filter((id) => id !== user?.id)));
      if (ids.length === 0) return [] as { id: string; name: string; role: string }[];
      const { data: profiles, error: profilesError } = await (supabase.rpc as any)("company_active_member_options");
      if (profilesError) throw profilesError;
      const roleByUser = new Map((roles ?? []).map((r) => [r.user_id, r.role]));
      return ((profiles ?? []) as { id: string; full_name: string | null; company_id: string }[])
        .filter((p) => p.company_id === currentCompanyId && ids.includes(p.id))
        .map((p) => ({
          id: p.id,
          name: p.full_name ?? "Gestor",
          role: roleByUser.get(p.id) ?? "manager",
        }));
    },
  });

  const nameOf = (id: string | null | undefined): string => (id ? (names[id]?.name ?? "Usuário") : "—");
  const jobOf = (id: string | null | undefined): string => (id ? names[id]?.jobTitle : null) ?? "—";

  // ---- Send email helper (best-effort, never block UI) ----
  async function sendVacationEmail(
    vacationId: string,
    template:
      | "vacation_request"
      | "vacation_approved"
      | "vacation_rejected"
      | "vacation_created_by_manager"
      | "vacation_change_requested",
    triggerSource:
      | "vacation_request"
      | "vacation_approved"
      | "vacation_rejected"
      | "vacation_created_by_manager"
      | "vacation_change_requested",
    suffix: string,
  ) {
    try {
      const { data, error } = await (supabase as any).rpc("vacation_notify_payload", {
        _vacation_id: vacationId,
      });
      if (error) throw error;
      const p = data as any;
      const startDate = fmt(p.start_date);
      const endDate = fmt(p.end_date);
      const totalDays = daysBetween(p.start_date, p.end_date);
      const reviewUrl = buildAppUrl("/app/ferias");
      let to: string | undefined;
      let templateData: Record<string, any> = {
        startDate,
        endDate,
        totalDays,
        reviewUrl,
        appUrl: reviewUrl,
      };
      if (template === "vacation_request") {
        to = p.approver?.email;
        templateData.employeeName = p.employee?.name;
        templateData.note = p.decision_reason ?? undefined;
      } else if (template === "vacation_approved" || template === "vacation_rejected") {
        to = p.employee?.email;
        templateData.decidedBy = p.decided_by?.name;
        templateData.reason = p.decision_reason ?? undefined;
      } else if (template === "vacation_created_by_manager") {
        to = p.employee?.email;
        templateData.employeeName = p.employee?.name;
        templateData.managerName = p.decided_by?.name;
      } else if (template === "vacation_change_requested") {
        to = p.approver?.email ?? p.decided_by?.email;
        templateData.employeeName = p.employee?.name;
        templateData.reason = p.decision_reason ?? undefined;
      }
      if (!to) return;
      await sendTransactionalEmail({
        templateName: template,
        recipientEmail: to,
        idempotencyKey: `${template}-${vacationId}-${suffix}`,
        triggerSource,
        companyId: p.company_id,
        templateData,
      });
    } catch (e) {
      console.error("[vacation email]", template, e);
    }
  }

  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [workLocation, setWorkLocation] = useState("");
  const [note, setNote] = useState("");
  const [priorValidation, setPriorValidation] = useState<"sim" | "nao">("nao");
  const [validatedBy, setValidatedBy] = useState("");

  // O Local de trabalho do pedido herda o Setor do cadastro do utilizador (Usuários → Setor);
  // sem Setor, usa o local de trabalho do perfil, como antes. O funcionário pode alterar.
  const profileWorkLocation =
    ((myProfile as { sector?: string | null } | null)?.sector ?? "").trim() || myProfile?.work_location || "";

  // ----- Rascunho automático do pedido de férias -----
  interface VacationRequestDraft extends Record<string, unknown> {
    start: string;
    end: string;
    workLocation: string;
    note: string;
    priorValidation: "sim" | "nao";
    validatedBy: string;
  }
  const appliedDraftRef = useRef(false);
  const restoredDraftRef = useRef<VacationRequestDraft | null>(null);
  const clearedDraftRef = useRef(false);
  const draftDirty =
    !!start ||
    !!end ||
    !!note ||
    priorValidation !== "nao" ||
    !!validatedBy.trim() ||
    (workLocation !== "" && workLocation !== profileWorkLocation);
  const draft = useFormDraft<VacationRequestDraft>({
    formId: "vacation-request",
    userId: user?.id,
    companyId: currentCompanyId,
    dirty: draftDirty,
  });
  const applyDraft = (values: VacationRequestDraft) => {
    appliedDraftRef.current = true;
    setStart(values.start);
    setEnd(values.end);
    setWorkLocation(values.workLocation);
    setNote(values.note);
    setPriorValidation(values.priorValidation);
    setValidatedBy(values.validatedBy);
  };
  useEffect(() => {
    if (!draft.restored || appliedDraftRef.current) return;
    restoredDraftRef.current = draft.restored;
    if (!draft.conflict) applyDraft(draft.restored);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft.restored, draft.conflict]);
  useEffect(() => {
    // Si tras limpiar (envío o descarte) la persona vuelve a escribir, se reactiva el rascunho.
    if (clearedDraftRef.current && !draftDirty) return;
    if (draftDirty) clearedDraftRef.current = false;
    if (draft.restored && !appliedDraftRef.current) return; // rascunho pendente de decisão
    if (!draftDirty) return;
    draft.save({ start, end, workLocation, note, priorValidation, validatedBy }, { open: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [start, end, workLocation, note, priorValidation, validatedBy, draftDirty]);
  const clearDraft = () => {
    clearedDraftRef.current = true;
    appliedDraftRef.current = false;
    restoredDraftRef.current = null;
    draft.clear();
  };

  useEffect(() => {
    if (!workLocation && profileWorkLocation && !appliedDraftRef.current && !restoredDraftRef.current) {
      setWorkLocation(profileWorkLocation);
    }
  }, [profileWorkLocation, workLocation]);

  const create = useMutation({
    mutationFn: async () => {
      if (!start || !end) throw new Error(tr("Informe início e fim"));
      if (end < start) throw new Error(tr("Data final deve ser após o início"));
      if (!currentCompanyId || !user?.id) throw new Error(tr("Empresa não selecionada"));
      if (priorValidation === "sim" && !validatedBy.trim()) {
        throw new Error(tr("Informe quem realizou a validação prévia"));
      }
      const { data, error } = await supabase
        .from("vacation_requests")
        .insert({
          company_id: currentCompanyId,
          user_id: user.id,
          start_date: start,
          end_date: end,
          work_location: workLocation.trim() || null,
          note: note.trim() || null,
          prior_validation: priorValidation === "sim",
          validated_by: priorValidation === "sim" ? validatedBy.trim() : null,
        })
        .select("id")
        .single();
      if (error) throw error;
      if (data?.id) await sendVacationEmail(data.id, "vacation_request", "vacation_request", "create");
    },
    onSuccess: () => {
      clearDraft();
      toast.success(tr("Solicitação enviada"));
      setStart("");
      setEnd("");
      setWorkLocation(profileWorkLocation);
      setNote("");
      setPriorValidation("nao");
      setValidatedBy("");
      qc.invalidateQueries({ queryKey: ["vacations"] });
    },
    onError: (e: any) => toast.error(e.message ?? "Falha ao solicitar"),
  });

  // ----- Manager creates vacation for a chosen employee -----
  const [mgrTargetUser, setMgrTargetUser] = useState<string>("");
  const [mgrStart, setMgrStart] = useState("");
  const [mgrEnd, setMgrEnd] = useState("");
  const [mgrNote, setMgrNote] = useState("");
  const mgrCreate = useMutation({
    mutationFn: async () => {
      if (!mgrTargetUser) throw new Error(tr("Selecione o colaborador"));
      if (!mgrStart || !mgrEnd) throw new Error(tr("Informe início e fim"));
      if (mgrEnd < mgrStart) throw new Error(tr("Data final deve ser após o início"));
      if (!currentCompanyId) throw new Error(tr("Empresa não selecionada"));
      const { data, error } = await supabase
        .from("vacation_requests")
        .insert({
          company_id: currentCompanyId,
          user_id: mgrTargetUser,
          start_date: mgrStart,
          end_date: mgrEnd,
          note: mgrNote.trim() || null,
          prior_validation: false,
        })
        .select("id")
        .single();
      if (error) throw error;
      if (data?.id) {
        await sendVacationEmail(
          data.id,
          "vacation_created_by_manager",
          "vacation_created_by_manager",
          "manager-create",
        );
      }
    },
    onSuccess: () => {
      // SUP-2026-000314: férias marcadas pelo gestor ficam logo aprovadas (o banco decide).
      toast.success(tr("Férias marcadas e aprovadas — o colaborador foi notificado"));
      setMgrTargetUser("");
      setMgrStart("");
      setMgrEnd("");
      setMgrNote("");
      qc.invalidateQueries({ queryKey: ["vacations"] });
    },
    onError: (e: any) => toast.error(e.message ?? "Falha ao agendar"),
  });

  const decide = useMutation({
    mutationFn: async (vars: { id: string; action: "aprovar" | "rejeitar" | "cancelar"; reason?: string }) => {
      const { error } = await (supabase as any).rpc("vacation_decide", {
        _id: vars.id,
        _action: vars.action,
        _reason: vars.reason ?? null,
      });
      if (error) throw error;
      if (vars.action === "aprovar") {
        await sendVacationEmail(vars.id, "vacation_approved", "vacation_approved", "approve");
      } else if (vars.action === "rejeitar") {
        await sendVacationEmail(vars.id, "vacation_rejected", "vacation_rejected", "reject");
      }
    },
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ["vacations"] });
      if (vars.action === "cancelar") {
        setCancelTarget(null);
        toast.success(tr("Pedido de férias cancelado. O histórico foi preservado."));
      }
    },
    onError: (e: any) => toast.error(e.message ?? "Falha na operação"),
  });

  const requestAuth = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as any).rpc("vacation_request_authorization", { _id: id });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["vacations"] });
      toast.success(tr("Pedido marcado como aguardando aprovação"));
    },
    onError: (e: any) => toast.error(e.message ?? "Falha na operação"),
  });

  const [forwardTarget, setForwardTarget] = useState<VacationRow | null>(null);
  const [forwardApprover, setForwardApprover] = useState("");
  const [forwardReason, setForwardReason] = useState("");
  const forward = useMutation({
    mutationFn: async (vars: { id: string; approverId: string; reason?: string }) => {
      const { error } = await (supabase as any).rpc("vacation_forward_for_authorization", {
        _id: vars.id,
        _approver_id: vars.approverId,
        _reason: vars.reason || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setForwardTarget(null);
      setForwardApprover("");
      setForwardReason("");
      qc.invalidateQueries({ queryKey: ["vacations"] });
      toast.success(tr("Pedido enviado para autorização"));
    },
    onError: (e: any) => toast.error(e.message ?? "Falha ao encaminhar pedido"),
  });

  /** ADR-046: cancelamento de férias exige confirmação explícita + motivo. */
  const [cancelTarget, setCancelTarget] = useState<VacationCancelTarget | null>(null);

  const confirmMutation = useMutation({
    mutationFn: async (vars: { id: string; action: "confirmar" | "solicitar_alteracao"; reason?: string }) => {
      const { error } = await (supabase as any).rpc("vacation_confirm", {
        _id: vars.id,
        _action: vars.action,
        _reason: vars.reason ?? null,
      });
      if (error) throw error;
      if (vars.action === "solicitar_alteracao") {
        await sendVacationEmail(vars.id, "vacation_change_requested", "vacation_change_requested", "change-req");
      }
    },
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ["vacations"] });
      toast.success(vars.action === "confirmar" ? "Férias confirmadas" : "Alteração solicitada");
    },
    onError: (e: any) => toast.error(e.message ?? "Falha na operação"),
  });

  const pending = rows.filter((r) => r.status === "pendente" || r.status === "aguardando_aprovacao");
  // Filtros de visão
  const [filterUser, setFilterUser] = useState<string>("all");

  // Notificação: abre já no funcionário em questão e destaca o pedido.
  const focusSearch = Route.useSearch();
  const focusVacationId = focusSearch.vacation ?? null;
  const focusEmployeeId =
    focusSearch.employee ?? (focusVacationId ? (rows.find((r) => r.id === focusVacationId)?.user_id ?? null) : null);
  useEffect(() => {
    if (focusEmployeeId) setFilterUser(focusEmployeeId);
  }, [focusEmployeeId]);
  useEffect(() => {
    if (!focusVacationId) return;
    let tries = 0;
    const timer = window.setInterval(() => {
      tries += 1;
      const el = document.querySelector<HTMLElement>(`[data-vacation-id="${focusVacationId}"]`);
      if (el) {
        window.clearInterval(timer);
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        // Foco exato: pisca alguns segundos e fica marcado (contorno + fundo) até sair da tela.
        el.setAttribute("tabindex", "-1");
        el.focus({ preventScroll: true });
        el.classList.add("ring-4", "ring-primary", "ring-offset-2", "rounded-lg", "bg-primary/10", "animate-pulse");
        window.setTimeout(() => el.classList.remove("animate-pulse"), 4500);
      } else if (tries > 25) {
        window.clearInterval(timer);
      }
    }, 300);
    return () => window.clearInterval(timer);
  }, [focusVacationId, rows.length]);
  const [filterMonth, setFilterMonth] = useState<string>(""); // YYYY-MM
  const [filterYear, setFilterYear] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterLocation, setFilterLocation] = useState<string>("");
  const [filterJob, setFilterJob] = useState<string>("all");
  const [businessOnly, setBusinessOnly] = useState<boolean>(false);

  const matchesFilters = (r: VacationRow): boolean => {
    // O pedido aberto pela notificação aparece sempre, mesmo com outros filtros ativos.
    if (focusVacationId && r.id === focusVacationId) return true;
    if (filterUser !== "all" && r.user_id !== filterUser) return false;
    if (filterStatus !== "all" && r.status !== filterStatus) return false;
    if (filterYear !== "all") {
      const sY = r.start_date.slice(0, 4);
      const eY = r.end_date.slice(0, 4);
      if (sY !== filterYear && eY !== filterYear) return false;
    }
    if (filterMonth) {
      // Mês "intersecta" o intervalo?
      const monthStart = filterMonth + "-01";
      const [yy, mm] = filterMonth.split("-").map(Number);
      const monthEnd = new Date(Date.UTC(yy, mm, 0)).toISOString().slice(0, 10);
      if (r.end_date < monthStart || r.start_date > monthEnd) return false;
    }
    if (filterJob !== "all" && (names[r.user_id]?.jobTitle ?? "").trim() !== filterJob) return false;
    if (filterLocation.trim()) {
      const q = filterLocation.trim().toLowerCase();
      if (!(r.work_location ?? "").toLowerCase().includes(q)) return false;
    }
    return true;
  };

  const filtered = rows.filter(matchesFilters);
  // Aprovadas agrupadas pelo(s) mês(es) do período, na ordem em que aparecem na lista.
  const todayKey = new Date().toLocaleDateString("en-CA"); // AAAA-MM-DD, data local
  // SUP-277: primeiro o mês atual, depois o seguinte, e assim por diante (data de início
  // crescente). As férias que já terminaram antes deste mês ficam no fim, da mais recente
  // para a mais antiga.
  const currentMonthStartKey = todayKey.slice(0, 7) + "-01";
  const approved = filtered
    .filter((r) => r.status === "aprovado")
    .slice()
    .sort((a, b) => {
      const aPast = a.end_date < currentMonthStartKey;
      const bPast = b.end_date < currentMonthStartKey;
      if (aPast !== bPast) return aPast ? 1 : -1;
      if (aPast) return b.start_date.localeCompare(a.start_date);
      return a.start_date.localeCompare(b.start_date) || a.end_date.localeCompare(b.end_date);
    });
  const approvedGroups = (() => {
    const map = new Map<string, VacationRow[]>();
    for (const r of approved) {
      const label = vacationMonthGroupLabel(r.start_date, r.end_date);
      const list = map.get(label);
      if (list) list.push(r);
      else map.set(label, [r]);
    }
    return Array.from(map, ([label, items]) => ({ label, items }));
  })();
  const jobOptions = Array.from(
    new Set(rows.map((r) => (names[r.user_id]?.jobTitle ?? "").trim()).filter((j) => j.length > 0)),
  ).sort((a, b) => a.localeCompare(b, "pt"));
  const history = rows.filter((r) => (r.status === "rejeitado" || r.status === "cancelado") && matchesFilters(r));

  const yearOptions = useMemo(() => {
    const ys = new Set<string>();
    for (const r of rows) {
      ys.add(r.start_date.slice(0, 4));
      ys.add(r.end_date.slice(0, 4));
    }
    return Array.from(ys).sort().reverse();
  }, [rows]);

  // ----- Export (Excel/PDF) using shared exporter -----
  const { data: companyMeta } = useQuery({
    queryKey: ["company-meta-ferias", currentCompanyId],
    enabled: !!currentCompanyId,
    queryFn: async () => {
      const { data } = await supabase
        .from("companies")
        .select("name, primary_color")
        .eq("id", currentCompanyId!)
        .maybeSingle();
      return data ?? null;
    },
  });

  function exportVacations(kind: "xlsx" | "pdf", subset: VacationRow[]) {
    const columns = [
      { header: "Colaborador", accessor: (r: VacationRow) => nameOf(r.user_id) },
      { header: "Função", accessor: (r: VacationRow) => jobOf(r.user_id) },
      { header: "Local", accessor: (r: VacationRow) => r.work_location ?? "—" },
      { header: "Início", accessor: (r: VacationRow) => fmt(r.start_date) },
      { header: "Fim", accessor: (r: VacationRow) => fmt(r.end_date) },
      { header: businessOnly ? "Dias úteis" : "Dias", accessor: (r: VacationRow) => countDays(r) },
      { header: "Estado", accessor: (r: VacationRow) => STATUS_LABEL[r.status] },
    ];
    const subtitleParts: string[] = [];
    if (filterUser !== "all") subtitleParts.push(`Colaborador: ${nameOf(filterUser)}`);
    if (filterMonth) subtitleParts.push(`Mês: ${filterMonth}`);
    if (filterYear !== "all") subtitleParts.push(`Ano: ${filterYear}`);
    if (filterStatus !== "all")
      subtitleParts.push(`Estado: ${STATUS_LABEL[filterStatus as VacationStatus] ?? filterStatus}`);
    if (filterLocation.trim()) subtitleParts.push(`Local: ${filterLocation.trim()}`);
    const meta = {
      fileName: `ferias-${new Date().toISOString().slice(0, 10)}`,
      title: "Férias",
      companyName: companyMeta?.name ?? null,
      primaryColor: companyMeta?.primary_color ?? null,
      subtitle: subtitleParts.join(" · ") || null,
    };
    if (kind === "xlsx") exportToExcel(subset, columns, meta);
    else exportToPdf(subset, columns, meta);
  }

  const countDays = (r: VacationRow) =>
    businessOnly ? businessDaysBetween(r.start_date, r.end_date) : daysBetween(r.start_date, r.end_date);

  const uniqueUsers = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of rows) map.set(r.user_id, nameOf(r.user_id));
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [rows, names]);
  const awaitingMyConfirm = rows.filter((r) => r.status === "pendente_confirmacao" && r.user_id === user?.id);
  const awaitingTheirConfirm = rows.filter((r) => r.status === "pendente_confirmacao" && r.user_id !== user?.id);

  // Requests this user needs to decide on
  // Pedido novo de funcionário (pendente e não reencaminhado a um gestor específico):
  // qualquer gestor, owner ou Super Admin da empresa pode decidir (o banco já o permite
  // em vacation_decide), incluindo pedidos reencaminhados ou aguardando aprovação.
  const canDecideAnyPending = isManager || isOwner || isSuperAdmin;
  const toApprove = rows.filter(
    (r) =>
      (r.status === "pendente" || r.status === "aguardando_aprovacao") &&
      r.user_id !== user?.id &&
      // Todos os gestores/owners/Super Admin decidem pedidos pendentes e aguardando aprovação,
      // incluindo os reencaminhados (pedido da operação, 26/10/2026). O banco já o permite.
      (r.assigned_approver_id === user?.id || canDecideAnyPending),
  );
  const toApproveIds = new Set(toApprove.map((r) => r.id));
  const forwardedByMe = rows.filter(
    (r) => r.status === "pendente" && r.forwarded_by === user?.id && r.user_id !== user?.id && !toApproveIds.has(r.id),
  );
  // Super Admin e Owner: acompanham (só leitura) os pedidos pendentes que estão com outro aprovador,
  // para o "Abrir" das notificações e do painel encontrar o pedido. A decisão continua com o aprovador.
  const alreadyListedIds = new Set([...toApprove, ...(isManager ? forwardedByMe : [])].map((r) => r.id));
  const pendingWithOthers =
    isSuperAdmin || isOwner
      ? rows.filter(
          (r) =>
            (r.status === "pendente" || r.status === "aguardando_aprovacao") &&
            r.user_id !== user?.id &&
            !alreadyListedIds.has(r.id),
        )
      : [];

  return (
    <div className="flex flex-col gap-6">
      <header className="flex items-center gap-3">
        <div className="grid h-10 w-10 place-items-center rounded-lg bg-primary/15 text-primary-ink">
          <Plane className="h-5 w-5" />
        </div>
        <div>
          <h1 className="font-display text-2xl font-semibold">{tr("Férias/Ausência")}</h1>
          <p className="text-sm text-muted-foreground">
            {isManager
              ? tr("Aprove solicitações e acompanhe o calendário da equipe.")
              : tr("Solicite e acompanhe férias ou ausências.")}
          </p>
        </div>
      </header>

      {/* New request form — any member can request */}
      {!!user && !!currentCompanyId && (
        <section className="order-40 rounded-2xl border border-border bg-card p-5">
          <h2 className="mb-3 flex items-center gap-2 font-semibold">
            <Plus className="h-4 w-4" /> {tr("Nova Solicitação")}
          </h2>
          {draft.savedAt !== null && (
            <div className="mb-3">
              <DraftNotice
                savedAt={draft.savedAt}
                conflict={draft.conflict}
                onUseDraft={() => {
                  if (restoredDraftRef.current) applyDraft(restoredDraftRef.current);
                }}
                onDiscard={() => {
                  // Limpa o rascunho e repõe os campos iniciais; clearedDraftRef
                  // impede que o autosave o recrie até haver nova alteração.
                  clearDraft();
                  setStart("");
                  setEnd("");
                  setWorkLocation(profileWorkLocation);
                  setNote("");
                  setPriorValidation("nao");
                  setValidatedBy("");
                }}
              />
            </div>
          )}
          <div className="grid gap-3 md:grid-cols-3">
            <div>
              <Label htmlFor="start">{tr("Data de início")}</Label>
              <Input id="start" type="date" value={start} onChange={(e) => setStart(e.target.value)} />
              <p className="mt-1 text-xs text-muted-foreground">
                {tr("Coloque o primeiro dia em que não vai trabalhar, mesmo sendo sábado ou feriado.")}
              </p>
            </div>
            <div>
              <Label htmlFor="end">{tr("Data de fim")}</Label>
              <Input id="end" type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
              <p className="mt-1 text-xs text-muted-foreground">
                {tr("Coloque o último dia de férias/ausência; no dia seguinte assumimos disponibilidade.")}
              </p>
            </div>
            <div>
              <Label htmlFor="work-location">{tr("Local de trabalho")}</Label>
              <Input
                id="work-location"
                value={workLocation}
                onChange={(e) => setWorkLocation(e.target.value)}
                placeholder={tr("Informe o local de trabalho")}
                maxLength={200}
              />
            </div>
            <div className="md:col-span-3">
              <Label htmlFor="note">{tr("Observação (opcional)")}</Label>
              <Textarea
                id="note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={tr("Motivo, contexto...")}
              />
            </div>
            <div className="md:col-span-3 space-y-2 rounded-lg border border-border/60 bg-muted/30 p-3">
              <Label>{tr("No local de trabalho já houve validação prévia?")}</Label>
              <RadioGroup
                value={priorValidation}
                onValueChange={(v) => setPriorValidation(v as "sim" | "nao")}
                className="flex gap-6"
              >
                <label className="flex items-center gap-2 text-sm">
                  <RadioGroupItem value="sim" id="pv-sim" /> {tr("Sim")}
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <RadioGroupItem value="nao" id="pv-nao" /> {tr("Não")}
                </label>
              </RadioGroup>
              {priorValidation === "sim" && (
                <div>
                  <Label htmlFor="validated-by">{tr("Quem validou?")}</Label>
                  <Input
                    id="validated-by"
                    value={validatedBy}
                    onChange={(e) => setValidatedBy(e.target.value)}
                    placeholder={tr("Ex.: Supervisor João, Cliente Happy Kot...")}
                    maxLength={200}
                  />
                </div>
              )}
              <p className="text-xs text-muted-foreground">
                {tr("Isto não substitui a aprovação do gestor — é apenas contexto operacional.")}
              </p>
            </div>
          </div>
          <div className="mt-3 flex justify-end">
            <Button onClick={() => create.mutate()} disabled={create.isPending || !start || !end}>
              {tr("Enviar solicitação")}
            </Button>
          </div>
        </section>
      )}

      {/* Manager: pending */}
      {(isManager || toApprove.length > 0) && (
        <section className="order-10 rounded-2xl border border-border bg-card p-5">
          <h2 className="mb-3 font-semibold">{tr("Aguardando sua decisão (")}{toApprove.length})</h2>
          {toApprove.length === 0 ? (
            <p className="text-sm text-muted-foreground">{tr("Nada para aprovar agora.")}</p>
          ) : (
            <ul className="space-y-2">
              {toApprove.map((r) => (
                <PendingRow
                  key={r.id}
                  row={r}
                  name={nameOf(r.user_id)}
                  onApprove={() => decide.mutate({ id: r.id, action: "aprovar" })}
                  onReject={(reason) => decide.mutate({ id: r.id, action: "rejeitar", reason })}
                  // Fluxo antigo (modal + vacation_forward_for_authorization) desativado aqui.
                  awaiting={r.status === "aguardando_aprovacao"}
                  onForward={r.status === "pendente" ? () => requestAuth.mutate(r.id) : undefined}
                />
              ))}
            </ul>
          )}
        </section>
      )}

      {pendingWithOthers.length > 0 && (
        <section className="order-15 rounded-2xl border border-border bg-card p-5">
          <h2 className="mb-1 font-semibold">{tr("Pendentes com outro aprovador (")}{pendingWithOthers.length})</h2>
          <p className="mb-3 text-xs text-muted-foreground">
            {tr("Visível para Super Admin e Owner. A decisão continua com o aprovador indicado.")}
          </p>
          <ul className="space-y-2">
            {pendingWithOthers.map((r) => (
              <li
                key={r.id}
                data-vacation-id={r.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3"
              >
                <div className="min-w-0">
                  <div className="font-medium">{nameOf(r.user_id)}</div>
                  <div className="text-sm text-muted-foreground">
                    {fmt(r.start_date)} → {fmt(r.end_date)} {tr("· Aprovador:")}{" "}
                    {r.assigned_approver_id ? nameOf(r.assigned_approver_id) : tr("Não definido")}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {r.status === "aguardando_aprovacao" ? tr("Aguardando aprovação") : tr("Pendente")}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {isManager && forwardedByMe.length > 0 && (
        <section className="order-15 rounded-2xl border border-border bg-card p-5">
          <h2 className="mb-3 font-semibold">{tr("Enviados para autorização (")}{forwardedByMe.length})</h2>
          <ul className="space-y-2">
            {forwardedByMe.map((r) => (
              <li
                key={r.id}
                data-vacation-id={r.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3"
              >
                <div>
                  <div className="font-medium">{nameOf(r.user_id)}</div>
                  <div className="text-sm text-muted-foreground">
                    {fmt(r.start_date)} → {fmt(r.end_date)} {tr("· Autorizador:")} {nameOf(r.assigned_approver_id)}
                  </div>
                  <div className="text-xs text-muted-foreground">{tr("Aguardando decisão")}</div>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setForwardTarget(r);
                    setForwardApprover(r.assigned_approver_id ?? "");
                    setForwardReason("");
                  }}
                >
                  <Send className="h-4 w-4" /> {tr("Reencaminhar")}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Manager: agendar férias para um colaborador */}
      {isManager && (
        <section className="order-50 rounded-2xl border border-border bg-card p-5">
          <h2 className="mb-3 flex items-center gap-2 font-semibold">
            <Plus className="h-4 w-4" /> {tr("Marcar férias a um colaborador")}
          </h2>
          <p className="mb-3 text-xs text-muted-foreground">
            {tr("As férias ficam aprovadas de imediato. O colaborador recebe uma notificação e um e-mail a informar quem as marcou e o período.")}
          </p>
          <div className="grid gap-3 md:grid-cols-4">
            <div className="md:col-span-2">
              <Label>{tr("Colaborador")}</Label>
              <Select value={mgrTargetUser} onValueChange={setMgrTargetUser}>
                <SelectTrigger>
                  <SelectValue placeholder={tr("Selecionar…")} />
                </SelectTrigger>
                <SelectContent>
                  {members
                    .filter((m) => m.id !== user?.id)
                    .map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.name}
                        {m.jobTitle ? ` — ${m.jobTitle}` : ""}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>{tr("Início")}</Label>
              <Input type="date" value={mgrStart} onChange={(e) => setMgrStart(e.target.value)} />
            </div>
            <div>
              <Label>{tr("Fim")}</Label>
              <Input type="date" value={mgrEnd} onChange={(e) => setMgrEnd(e.target.value)} />
            </div>
            <div className="md:col-span-4">
              <Label>{tr("Nota (opcional)")}</Label>
              <Textarea
                value={mgrNote}
                onChange={(e) => setMgrNote(e.target.value)}
                placeholder={tr("Contexto, motivo, instruções...")}
              />
            </div>
          </div>
          <div className="mt-3 flex justify-end">
            <Button
              onClick={() => mgrCreate.mutate()}
              disabled={mgrCreate.isPending || !mgrTargetUser || !mgrStart || !mgrEnd}
            >
              {tr("Agendar")}
            </Button>
          </div>
        </section>
      )}

      {/* Employee: vacations awaiting MY confirmation */}
      {awaitingMyConfirm.length > 0 && (
        <section className="order-16 rounded-2xl border border-amber-500/40 bg-amber-500/5 p-5">
          <h2 className="mb-3 font-semibold">{tr("Aguardando sua confirmação (")}{awaitingMyConfirm.length})</h2>
          <p className="mb-3 text-xs text-muted-foreground">
            {tr("O gestor agendou estas férias em seu nome. Confirme ou solicite alteração.")}
          </p>
          <ul className="space-y-2">
            {awaitingMyConfirm.map((r) => (
              <ConfirmRow
                key={r.id}
                row={r}
                onAccept={() => confirmMutation.mutate({ id: r.id, action: "confirmar" })}
                onRequestChange={(reason) =>
                  confirmMutation.mutate({ id: r.id, action: "solicitar_alteracao", reason })
                }
                onCancel={() =>
                  setCancelTarget({
                    id: r.id,
                    employeeName: "Você",
                    periodLabel: `${fmt(r.start_date)} → ${fmt(r.end_date)}`,
                    statusLabel: STATUS_LABEL[r.status],
                  })
                }
              />
            ))}
          </ul>
        </section>
      )}

      {/* Manager view: vacations awaiting employee confirmation */}
      {isManager && awaitingTheirConfirm.length > 0 && (
        <section className="order-17 rounded-2xl border border-border bg-card p-5">
          <h2 className="mb-3 font-semibold">
            {tr("Pendentes de confirmação do funcionário (")}{awaitingTheirConfirm.length})
          </h2>
          <ul className="divide-y divide-border">
            {awaitingTheirConfirm.map((r) => (
              <RecordHistoryMenu key={r.id} entityType="vacation" entityId={r.id}>
                <li data-vacation-id={r.id} className="flex items-center justify-between gap-3 py-2">
                  <div>
                    <div className="font-medium">{nameOf(r.user_id)}</div>
                    <div className="text-sm text-muted-foreground">
                      {fmt(r.start_date)} → {fmt(r.end_date)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`rounded-full px-2 py-0.5 text-xs ${STATUS_TONE.pendente_confirmacao}`}>
                      {STATUS_LABEL.pendente_confirmacao}
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        setCancelTarget({
                          id: r.id,
                          employeeName: nameOf(r.user_id),
                          periodLabel: `${fmt(r.start_date)} → ${fmt(r.end_date)}`,
                          statusLabel: STATUS_LABEL[r.status],
                        })
                      }
                    >
                      {tr("Cancelar")}
                    </Button>
                  </div>
                </li>
              </RecordHistoryMenu>
            ))}
          </ul>
        </section>
      )}

      {/* SUP-351: soma de férias por colaborador (como o Excel da Sara). */}
      {isManager && (
        <VacationYearSummary
          periods={rows}
          nameOf={(id) => names[id]?.name ?? members.find((m) => m.id === id)?.name ?? "Usuário"}
          userIds={members.map((m) => m.id)}
          companyName={companyMeta?.name ?? null}
        />
      )}

      {/* Approved calendar */}
      <section className="order-30 rounded-2xl border border-border bg-card p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-semibold">
            <CalendarIcon className="h-4 w-4" /> {tr("Aprovadas (")}{approved.length})
          </h2>
          {isManager && approved.length > 0 && (
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => exportVacations("xlsx", approved)}>
                <FileSpreadsheet className="h-4 w-4" /> {tr("Excel")}
              </Button>
              <Button size="sm" variant="outline" onClick={() => exportVacations("pdf", approved)}>
                <FileText className="h-4 w-4" /> PDF
              </Button>
            </div>
          )}
        </div>
        {isManager && (
          <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-7">
            <div>
              <Label className="text-xs">{tr("Colaborador")}</Label>
              <EmployeePicker
                employees={uniqueUsers.map((u) => ({ id: u.id, full_name: u.name }))}
                value={filterUser === "all" ? null : filterUser}
                onChange={(id: string) => setFilterUser(id || "all")}
                clearable
                placeholder={tr("Todos")}
                ariaLabel="Filtrar por colaborador"
              />
            </div>
            <div>
              <Label className="text-xs">{tr("Mês")}</Label>
              <Input type="month" value={filterMonth} onChange={(e) => setFilterMonth(e.target.value)} />
            </div>
            <div>
              <Label className="text-xs">{tr("Ano")}</Label>
              <Select value={filterYear} onValueChange={setFilterYear}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{tr("Todos")}</SelectItem>
                  {yearOptions.map((y) => (
                    <SelectItem key={y} value={y}>
                      {y}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">{tr("Estado")}</Label>
              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{tr("Todos")}</SelectItem>
                  <SelectItem value="pendente">{tr("Pendente")}</SelectItem>
                  <SelectItem value="aguardando_aprovacao">{tr("Aguardando")}</SelectItem>
                  <SelectItem value="pendente_confirmacao">{tr("Pendente de confirmação")}</SelectItem>
                  <SelectItem value="aprovado">{tr("Aprovado")}</SelectItem>
                  <SelectItem value="rejeitado">{tr("Rejeitado")}</SelectItem>
                  <SelectItem value="cancelado">{tr("Cancelado")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">{tr("Cargo")}</Label>
              <Select value={filterJob} onValueChange={setFilterJob}>
                <SelectTrigger aria-label={tr("Filtrar por cargo")}>
                  <SelectValue placeholder={tr("Todos")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{tr("Todos")}</SelectItem>
                  {jobOptions.map((j) => (
                    <SelectItem key={j} value={j}>
                      {j}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">{tr("Local de trabalho")}</Label>
              <Input
                value={filterLocation}
                onChange={(e) => setFilterLocation(e.target.value)}
                placeholder={tr("Filtrar por local…")}
              />
            </div>
            <div className="flex items-end gap-2">
              <Switch id="biz-only" checked={businessOnly} onCheckedChange={setBusinessOnly} />
              <Label htmlFor="biz-only" className="text-xs">
                {tr("Contar apenas dias úteis")}
              </Label>
            </div>
          </div>
        )}
        {!isManager && approved.length > 0 && (
          <div
            role="note"
            className="mb-4 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-900 dark:text-amber-200"
          >
            <div className="font-medium">{tr("Aviso sobre férias aprovadas")}</div>
            <div className="mt-1">
              {tr("Depois de aprovadas, as férias não podem ser canceladas pelo funcionário. O gestor mantém a opção de cancelar o pedido.")}
            </div>
          </div>
        )}
        {approved.length === 0 ? (
          <p className="text-sm text-muted-foreground">{tr("Nenhuma férias aprovada.")}</p>
        ) : (
          <ul className="divide-y divide-border">
            {approvedGroups.map((g) => (
              <Fragment key={g.label}>
                <li className="-mx-5 bg-primary px-5 py-2 text-center text-xs font-bold uppercase tracking-wide text-primary-foreground">
                  {g.label}
                </li>
                {g.items.map((r) => (
                  <li
                    key={r.id}
                    data-vacation-id={r.id}
                    title={r.end_date < todayKey ? tr("Férias já gozadas") : undefined}
                    className={`flex items-center justify-between gap-3 py-2 ${
                      r.end_date < todayKey ? "-mx-5 bg-muted/70 px-5" : ""
                    }`}
                  >
                    <div>
                      <div className="font-medium">
                        <span className="mr-2 font-mono text-xs font-normal text-muted-foreground">
                          {fmtRequestedAt(r.created_at)}
                        </span>
                        {isManager ? nameOf(r.user_id) : tr("Você")}
                        {isManager && (
                          <span className="ml-2 text-xs font-normal text-muted-foreground">· {jobOf(r.user_id)}</span>
                        )}
                      </div>
                      <div className="text-sm text-muted-foreground">
                        {fmt(r.start_date)} → {fmt(r.end_date)}
                        {" · "}
                        <span className="font-mono">
                          {countDays(r)} {businessOnly ? tr("dias úteis") : "dias"}
                        </span>
                        {r.work_location && <span> · {r.work_location}</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`rounded-full px-2 py-0.5 text-xs ${STATUS_TONE.aprovado}`}>aprovado</span>
                      {isManager && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            setCancelTarget({
                              id: r.id,
                              employeeName: r.user_id === user?.id ? "Você" : nameOf(r.user_id),
                              periodLabel: `${fmt(r.start_date)} → ${fmt(r.end_date)}`,
                              statusLabel: STATUS_LABEL[r.status],
                            })
                          }
                        >
                          {tr("Cancelar")}
                        </Button>
                      )}
                    </div>
                  </li>
                ))}
              </Fragment>
            ))}
          </ul>
        )}
      </section>

      {/* Own pending list */}
      {pending.some((r) => r.user_id === user?.id) && (
        <section className="order-20 rounded-2xl border border-border bg-card p-5">
          <h2 className="mb-3 font-semibold">{tr("Aguardando aprovação")}</h2>
          <ul className="divide-y divide-border">
            {pending
              .filter((r) => r.user_id === user?.id)
              .map((r) => (
                <RecordHistoryMenu key={r.id} entityType="vacation" entityId={r.id}>
                  <li data-vacation-id={r.id} className="flex items-center justify-between py-2">
                    <div>
                      <div className="font-medium">
                        {fmt(r.start_date)} → {fmt(r.end_date)}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {tr("Aprovador:")} {r.assigned_approver_id ? nameOf(r.assigned_approver_id) : tr("Não definido")}
                      </div>
                      {r.note && <div className="text-xs text-muted-foreground">{r.note}</div>}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`rounded-full px-2 py-0.5 text-xs ${STATUS_TONE.pendente}`}>
                        {tr("Aguardando aprovação")}
                      </span>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          setCancelTarget({
                            id: r.id,
                            employeeName: "Você",
                            periodLabel: `${fmt(r.start_date)} → ${fmt(r.end_date)}`,
                            statusLabel: STATUS_LABEL[r.status],
                          })
                        }
                      >
                        {tr("Cancelar")}
                      </Button>
                    </div>
                  </li>
                </RecordHistoryMenu>
              ))}
          </ul>
        </section>
      )}

      {/* History */}
      <section className="order-60 rounded-2xl border border-border bg-card p-5">
        <h2 className="mb-3 font-semibold">{tr("Histórico")}</h2>
        {isLoading ? (
          <p className="text-sm text-muted-foreground">{tr("Carregando…")}</p>
        ) : history.length === 0 ? (
          <p className="text-sm text-muted-foreground">{tr("Sem registros.")}</p>
        ) : (
          <ul className="divide-y divide-border">
            {history.map((r) => (
              <RecordHistoryMenu key={r.id} entityType="vacation" entityId={r.id}>
                <li data-vacation-id={r.id} className="flex items-center justify-between gap-3 py-2">
                  <div>
                    <div className="font-medium">
                      {isManager ? nameOf(r.user_id) : tr("Você")} — {fmt(r.start_date)} → {fmt(r.end_date)}
                    </div>
                    {r.decision_reason && (
                      <div className="text-xs text-muted-foreground">{tr("Motivo:")} {r.decision_reason}</div>
                    )}
                  </div>
                  <span className={`rounded-full px-2 py-0.5 text-xs ${STATUS_TONE[r.status]}`}>
                    {tr(STATUS_LABEL[r.status])}
                  </span>
                </li>
              </RecordHistoryMenu>
            ))}
          </ul>
        )}
      </section>

      <CancelVacationDialog
        target={cancelTarget}
        open={!!cancelTarget}
        onOpenChange={(v) => !v && setCancelTarget(null)}
        saving={decide.isPending}
        onConfirm={(id, reason) => decide.mutate({ id, action: "cancelar", reason })}
      />

      <Dialog open={!!forwardTarget} onOpenChange={(open) => !open && setForwardTarget(null)}>
        <DialogContent size="sm">
          <ModalHeader
            icon={Send}
            title={tr("Enviar pedido para autorização")}
            description={tr("Selecione um gestor ativo da mesma empresa para tomar a decisão final.")}
          />
          <ModalBody className="space-y-4">
            {forwardTarget && (
              <div className="rounded-lg border border-border bg-muted/30 p-3 text-sm">
                <div className="font-medium">{tr("Funcionário:")} {nameOf(forwardTarget.user_id)}</div>
                <div className="text-muted-foreground">
                  {tr("Período:")} {fmt(forwardTarget.start_date)} → {fmt(forwardTarget.end_date)} · {countDays(forwardTarget)}{" "}
                  dias
                </div>
                {forwardTarget.note && (
                  <div className="mt-1 text-muted-foreground">{tr("Observação:")} {forwardTarget.note}</div>
                )}
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="vacation-approver">{tr("Gestor autorizador *")}</Label>
              <Select value={forwardApprover} onValueChange={setForwardApprover}>
                <SelectTrigger id="vacation-approver">
                  <SelectValue placeholder={tr("Selecionar gestor")} />
                </SelectTrigger>
                <SelectContent>
                  {approvers.map((approver) => (
                    <SelectItem key={approver.id} value={approver.id}>
                      {approver.name} · {approver.role === "owner" ? tr("Owner") : tr("Gestor")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {approvers.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  {tr("Nenhum outro gestor ativo está disponível nesta empresa.")}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="vacation-forward-reason">{tr("Observação (opcional)")}</Label>
              <Textarea
                id="vacation-forward-reason"
                value={forwardReason}
                onChange={(e) => setForwardReason(e.target.value)}
                placeholder={tr("Contexto para o gestor autorizador")}
                maxLength={500}
              />
            </div>
          </ModalBody>
          <ModalFooter>
            <Button variant="outline" onClick={() => setForwardTarget(null)} disabled={forward.isPending}>
              {tr("Cancelar")}
            </Button>
            <Button
              onClick={() =>
                forwardTarget &&
                forward.mutate({ id: forwardTarget.id, approverId: forwardApprover, reason: forwardReason })
              }
              disabled={forward.isPending || !forwardApprover || approvers.length === 0}
            >
              <Send className="h-4 w-4" /> {tr("Enviar para autorização")}
            </Button>
          </ModalFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ConfirmRow({
  row,
  onAccept,
  onRequestChange,
  onCancel,
}: {
  row: VacationRow;
  onAccept: () => void;
  onRequestChange: (reason: string) => void;
  onCancel: () => void;
}) {
  const [requesting, setRequesting] = useState(false);
  const [reason, setReason] = useState("");
  return (
    <li data-vacation-id={row.id} className="rounded-lg border border-border bg-card p-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="font-medium">
            {fmt(row.start_date)} → {fmt(row.end_date)}
          </div>
          {row.decision_reason && (
            <div className="text-xs text-muted-foreground">{tr("Nota do gestor:")} {row.decision_reason}</div>
          )}
        </div>
        {!requesting ? (
          <div className="flex gap-2">
            <Button size="sm" onClick={onAccept}>
              <Check className="h-4 w-4" /> {tr("Confirmar")}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setRequesting(true)}>
              <Pencil className="h-4 w-4" /> {tr("Solicitar alteração")}
            </Button>
            <Button size="sm" variant="ghost" onClick={onCancel}>
              <XIcon className="h-4 w-4" /> {tr("Cancelar pedido")}
            </Button>
          </div>
        ) : null}
      </div>
      {requesting && (
        <div className="mt-3 space-y-2">
          <Label htmlFor={`c-${row.id}`}>{tr("Descreva a alteração pretendida")}</Label>
          <Textarea
            id={`c-${row.id}`}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={tr("Ex.: preferia adiar uma semana, conflito com...")}
          />
          <div className="flex justify-end gap-2">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setRequesting(false);
                setReason("");
              }}
            >
              {tr("Cancelar")}
            </Button>
            <Button
              size="sm"
              disabled={!reason.trim()}
              onClick={() => {
                onRequestChange(reason.trim());
                setRequesting(false);
                setReason("");
              }}
            >
              {tr("Enviar pedido de alteração")}
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}

function PendingRow({
  row,
  name,
  onApprove,
  onReject,
  onForward,
  awaiting,
}: {
  row: VacationRow;
  name: string;
  onApprove: () => void;
  onReject: (reason: string) => void;
  onForward?: () => void;
  awaiting?: boolean;
}) {
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  return (
    <li data-vacation-id={row.id} className="rounded-lg border border-border p-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="font-medium">{name}</div>
          <div className="text-sm text-muted-foreground">
            {fmt(row.start_date)} → {fmt(row.end_date)}
          </div>
          <div className="mt-1 space-y-0.5 text-xs text-muted-foreground">
            <div>{tr("Local:")} {row.work_location ?? "—"}</div>
            <div>
              {tr("Validação prévia:")}{" "}
              {row.prior_validation ? (
                <span className="text-success">{tr("Sim")}{row.validated_by ? ` — ${row.validated_by}` : ""}</span>
              ) : (
                tr("Não")
              )}
            </div>
          </div>
          {row.note && <div className="mt-1 text-xs text-muted-foreground">"{row.note}"</div>}
        </div>
        {!rejecting ? (
          <div className="flex gap-2">
            {awaiting ? (
              <span className="rounded-full bg-amber-500/15 px-2 py-1 text-xs text-amber-700 dark:text-amber-300">
                {tr("Aguardando aprovação")}
              </span>
            ) : (
              onForward && (
                <Button size="sm" variant="outline" onClick={onForward}>
                  <Send className="h-4 w-4" /> {tr("Pedir autorização")}
                </Button>
              )
            )}
            <Button size="sm" onClick={onApprove}>
              <Check className="h-4 w-4" /> {tr("Aprovar")}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setRejecting(true)}>
              <XIcon className="h-4 w-4" /> {tr("Rejeitar")}
            </Button>
          </div>
        ) : null}
      </div>
      {rejecting && (
        <div className="mt-3 space-y-2">
          <Label htmlFor={`r-${row.id}`}>{tr("Motivo da rejeição")}</Label>
          <Textarea
            id={`r-${row.id}`}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={tr("Explique o motivo...")}
          />
          <div className="flex justify-end gap-2">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setRejecting(false);
                setReason("");
              }}
            >
              {tr("Cancelar")}
            </Button>
            <Button
              size="sm"
              variant="destructive"
              disabled={!reason.trim()}
              onClick={() => {
                onReject(reason.trim());
                setRejecting(false);
                setReason("");
              }}
            >
              {tr("Confirmar rejeição")}
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}
