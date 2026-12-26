import { createFileRoute, Link } from "@tanstack/react-router";
import { sortTasksForList } from "@/lib/tasks/list-order";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import {
  Pause,
  Play,
  Square,
  Coffee,
  Clock as ClockIcon,
  AlertCircle,
  Flame,
  Plus,
  ShieldAlert,
  Send,
  LogIn,
  LogOut,
  Hand,
  Zap,
  Timer,
  LogIn as LogInIcon,
  UserX,
  Ban,
  XCircle,
  Archive,
  MapPin,
  Navigation,
  Copy,
  Info as InfoIcon,
  ChevronDown as ChevronDownIcon,
} from "lucide-react";
import { TaskDocuments } from "@/components/tasks/TaskDocuments";
import { TaskWorkInfo } from "@/components/tasks/TaskWorkInfo";
import { DeliveryReportButton, useDeliveryStatus } from "@/components/tasks/DeliveryReportButton";
import { useCompanyTimeZone } from "@/lib/company-time";
import { useTaskWorkInfo } from "@/lib/tasks/task-work-info";
import { Dialog, DialogContent, ModalBody, ModalFooter, ModalHeader } from "@/components/ui/dialog";
import {
  type TimeEntryRow,
  type TaskRow,
  type PunchMode,
  punchState,
  effectiveSecondsNow,
  formatStartedLateMinutes,
  formatDuration,
  formatHMS,
  transitionTask,
  requestTaskAuthorization,
  punchEmployeeManualStart,
  punchEmployeeManualEnd,
  PUNCH_MODE_LABELS,
  STATUS_LABELS,
  STATUS_TONE,
  isVisuallyLate,
  startedLateMinutes,
  resolveOperationalStatus,
  canBecomeAbsent,
  canArchiveBy,
  canCancelTask,
  canRefuseTask,
  transitionTaskWithScheduleRequest,
  addTaskCompletionNote,
} from "@/lib/tasks";
import { usePunchFlow } from "@/hooks/use-punch-flow";
import { PunchFlowOverlay } from "@/components/ponto/PunchFlowOverlay";
import type { PunchV2Response } from "@/lib/punch/v2";
import { formatWallDate, formatWallTime } from "@/lib/wall-clock";
import { OpenPunchRecoveryDialog } from "@/components/ponto/OpenPunchRecoveryDialog";
import { CancelTaskDialog } from "@/components/tasks/CancelTaskDialog";
import { ArchiveTaskDialog } from "@/components/tasks/ArchiveTaskDialog";
import { MarkAbsentDialog } from "@/components/tasks/MarkAbsentDialog";
import { fetchOpenEntrySelf } from "@/lib/punch/recovery";
import { defaultRecoveryEndInput } from "@/lib/punch/recovery-time";
import { isEmployeeCancelledTask } from "@/lib/task-refusal-view";
import { managerUpcomingFilter } from "@/lib/punch/manager-queue";
import { useOfflinePunch } from "@/hooks/use-offline-punch";
import { OfflinePunchBanner } from "@/components/ponto/OfflinePunchBanner";
import { OffDayPunchDialog } from "@/components/ponto/OffDayPunchDialog";
import { paidDayOffStatus } from "@/lib/punch/off-schedule";
import { offDayInfo, sameClientTaskToday } from "@/lib/punch/off-day";
import { applyLocalEvent, isLocalEntryId, type OfflinePunchEvent } from "@/lib/punch/offline-queue";
import { finishedPauses, formatPauseSeconds, type PauseRow } from "@/lib/ponto/history";
import { RefuseTaskDialog, type RefusalSubmitPayload } from "@/components/tasks/RefuseTaskDialog";
import { tr } from "@/i18n";

export const Route = createFileRoute("/app/ponto")({ component: PontoPage });

const PRIORITY_TONE: Record<string, string> = {
  baixa: "bg-muted text-muted-foreground",
  media: "bg-info/15 text-info",
  alta: "bg-warning/15 text-warning-foreground",
  urgente: "bg-destructive/15 text-destructive",
};

function toDatetimeLocalValue(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function manualDefaultDateTime(task?: TaskRow | null): string {
  const now = new Date();
  const sourceDate = task?.scheduled_for ?? task?.recurrence_date ?? task?.due_at ?? null;
  if (!sourceDate) return toDatetimeLocalValue(now);
  const datePart = sourceDate.slice(0, 10);
  const timePart = toDatetimeLocalValue(now).slice(11, 16);
  return `${datePart}T${timePart}`;
}

function localInputToIso(value: string): string {
  return new Date(value).toISOString();
}

function PontoPage() {
  const { user, isManager, isSuperAdmin, currentCompanyId } = useAuth();
  const qc = useQueryClient();
  const [, setNow] = useState(() => Date.now());
  const [modeChoice, setModeChoice] = useState<TaskRow | null>(null);
  const [manualStartTask, setManualStartTask] = useState<TaskRow | null>(null);
  const [manualStartAt, setManualStartAt] = useState("");
  const [manualEndOpen, setManualEndOpen] = useState(false);
  const [manualEndAt, setManualEndAt] = useState("");
  const [manualEndReason, setManualEndReason] = useState("");
  const [manualCompletionNote, setManualCompletionNote] = useState("");
  const [completionDialogOpen, setCompletionDialogOpen] = useState(false);
  const [completionNote, setCompletionNote] = useState("");
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const [recoveryAttemptedTaskId, setRecoveryAttemptedTaskId] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<TaskRow | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<TaskRow | null>(null);
  const [absenceTarget, setAbsenceTarget] = useState<TaskRow | null>(null);
  // ADR-062 — o funcionário recusa (nunca cancela) a tarefa atribuída.
  const [refuseTarget, setRefuseTarget] = useState<TaskRow | null>(null);
  // Ponto offline: só atua quando a empresa tem o interruptor ligado e não há rede.
  const offline = useOfflinePunch(user?.id, currentCompanyId, () => {
    void qc.invalidateQueries({ queryKey: ["punch-open"] });
    void qc.invalidateQueries({ queryKey: ["punch-open-task"] });
    void qc.invalidateQueries({ queryKey: ["punch-history"] });
    void qc.invalidateQueries({ queryKey: ["punch-upcoming"] });
    void qc.invalidateQueries({ queryKey: ["tasks"] });
  });
  const punch = usePunchFlow(offline);

  /** Depois de uma marcação guardada sem rede, mostra logo o novo estado do ponto. */
  function applyOfflineToScreen(res: PunchV2Response, task?: TaskRow | null) {
    if (res.code !== "OFFLINE_QUEUED" || !user) return false;
    const ev = (res.data as { event?: OfflinePunchEvent } | null)?.event;
    if (!ev) return false;
    const current = qc.getQueryData<TimeEntryRow | null>(["punch-open", user.id]) ?? null;
    qc.setQueryData(["punch-open", user.id], applyLocalEvent(current, ev));
    if (ev.op === "start" && task) qc.setQueryData(["punch-open-task", task.id], task);
    return true;
  }

  // Detalhe do ponto aberto (tarefa, cliente, tempo em aberto) para o modal
  // de Recuperação de Ponto Aberto.
  const { data: recoveryEntry } = useQuery({
    queryKey: ["punch-open-self", user?.id, recoveryOpen],
    queryFn: fetchOpenEntrySelf,
    enabled: !!user && recoveryOpen,
  });

  // Toast único por retorno de RPC v2 — sempre baseado no código do servidor.
  function handleV2Toast(res: PunchV2Response) {
    const msg = res.message ?? res.code;
    // 12/11/2026: só o texto amigável (antes mostrava "PUNCH_RESUMED — …").
    if (res.success) toast.success(msg);
    else toast.error(msg);
  }

  // Tick visual (1s) — apenas para renderização.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  // Modo padrão da empresa (config de RH).
  const { data: companyMode } = useQuery({
    queryKey: ["hr-punch-mode", currentCompanyId],
    queryFn: async () => {
      if (!currentCompanyId) return "automatico" as PunchMode;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase as any).rpc("get_company_punch_mode", {
        _company_id: currentCompanyId,
      });
      if (error) throw error;
      return (data as PunchMode | null) ?? "automatico";
    },
    enabled: !!currentCompanyId,
  });

  const effectiveMode = (t: Pick<TaskRow, "punch_mode_override">): PunchMode =>
    (t.punch_mode_override as PunchMode | null | undefined) ?? companyMode ?? "automatico";

  // Ponto aberto do próprio usuário
  const { data: openEntry } = useQuery({
    queryKey: ["punch-open", user?.id],
    queryFn: async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase.from("time_entries" as any) as any)
        .select("*")
        .eq("user_id", user!.id)
        .is("ended_at", null)
        .maybeSingle();
      if (error) throw error;
      return (data ?? null) as TimeEntryRow | null;
    },
    enabled: !!user,
  });

  // Tarefa vinculada ao ponto aberto
  const { data: openTask } = useQuery({
    queryKey: ["punch-open-task", openEntry?.task_id],
    queryFn: async () => {
      if (!openEntry?.task_id) return null;
      const { data, error } = await supabase.from("tasks").select("*").eq("id", openEntry.task_id).maybeSingle();
      if (error) throw error;
      return (data ?? null) as unknown as TaskRow | null;
    },
    enabled: !!openEntry,
  });

  // A mesma RPC que alimenta a recuperação também devolve o cliente por
  // SECURITY DEFINER. Ela cobre o contexto de Super Admin quando a leitura
  // direta de `clients` não consegue preencher o mapa da empresa ativa.
  const { data: openEntrySummary } = useQuery({
    queryKey: ["punch-open-summary", user?.id, openEntry?.id],
    queryFn: fetchOpenEntrySelf,
    enabled: !!user && !!openEntry?.id,
  });

  // Próximas tarefas do dia (quando não há ponto aberto)
  const { data: upcoming } = useQuery({
    queryKey: ["punch-upcoming", user?.id, isManager, isSuperAdmin, currentCompanyId],
    queryFn: async () => {
      if (!user) return [];
      let q = supabase
        .from("tasks")
        .select("*")
        // ADR-036: "arquivado" é visibilidade, não status. Tarefas arquivadas
        // saem da fila operacional; o status original permanece intacto.
        .is("archived_at", null)
        // Tarefas removidas (soft delete) saem da fila operacional.
        .is("deleted_at", null)
        // Canceladas não podem ser iniciadas: saem da fila da Folha de Ponto
        // (continuam visíveis na tela Tarefas, com o motivo do cancelamento).
        .in("status", ["pendente", "autorizado", "ausente", "em_andamento"])
        // Ordem cronológica pelo início real da tarefa (não pelo prazo/fim).
        .order("scheduled_for", { ascending: true, nullsFirst: false })
        .order("recurrence_date", { ascending: true, nullsFirst: false })
        .order("due_at", { ascending: true, nullsFirst: false })
        .limit(20);
      // Gestor/super admin: vê tarefas da empresa (toda a operação).
      // Funcionário: vê apenas as suas.
      if (isManager || isSuperAdmin) {
        if (currentCompanyId) q = q.eq("company_id", currentCompanyId);
        // SUP-2026-000092: só de hoje em diante (ou em andamento); as antigas
        // por resolver ficam em Tarefas e em Ponto · Gestão.
        q = q.or(managerUpcomingFilter());
      } else {
        q = q.eq("assigned_to", user.id);
      }
      const { data, error } = await q;
      if (error) throw error;
      const rows = sortTasksForList((data ?? []) as unknown as TaskRow[]);
      return isManager || isSuperAdmin ? rows : rows.filter((task) => !isEmployeeCancelledTask(task, user.id));
    },
    enabled: !!user && !openEntry,
  });

  // Mapa de clientes da empresa para exibir nome
  const { data: clientsMap } = useQuery({
    queryKey: ["clients-map", currentCompanyId],
    queryFn: async () => {
      if (!currentCompanyId) return {} as Record<string, string>;
      const { data, error } = await (supabase.from("clients" as never) as any)
        .select("id,name")
        .eq("company_id", currentCompanyId);
      if (error) throw error;
      const map: Record<string, string> = {};
      for (const r of (data ?? []) as unknown as { id: string; name: string }[]) map[r.id] = r.name;
      return map;
    },
    enabled: !!currentCompanyId,
  });

  /**
   * ADR-062 — colegas da mesma empresa para a sugestão INFORMATIVA de
   * reatribuição. RLS/RBAC decidem o que a sessão pode ler; se nada for
   * legível, a sugestão fica simplesmente indisponível.
   */
  const { data: companyMembers } = useQuery({
    queryKey: ["punch-company-members", currentCompanyId],
    queryFn: async () => {
      if (!currentCompanyId) return [] as { id: string; full_name: string | null }[];
      // ADR-062 — funcionários não leem user_roles/profiles de terceiros por RLS;
      // a RPC company_member_options devolve apenas (id, nome) dos colegas da empresa.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase.rpc as any)("company_active_member_options");
      if (error) throw error;
      return ((data ?? []) as { id: string; full_name: string | null; company_id: string }[])
        .filter((m) => m.company_id === currentCompanyId)
        .map(({ id, full_name }) => ({ id, full_name }));
    },
    enabled: !!currentCompanyId,
  });

  const refuseTask = useMutation({
    mutationFn: async (payload: RefusalSubmitPayload) => {
      if (!refuseTarget) throw new Error(tr("Tarefa não encontrada."));
      if (payload.requestedDate) {
        return transitionTaskWithScheduleRequest(refuseTarget.id, "recusar", payload.reason, {
          requestedDate: payload.requestedDate,
          requestedTime: payload.requestedTime,
          needsReassignment: !!payload.needsReassignment,
          suggestedEmployeeName: payload.suggestedEmployeeName,
        });
      }
      return transitionTask(refuseTarget.id, "recusar", payload.reason);
    },
    onSuccess: () => {
      setRefuseTarget(null);
      qc.invalidateQueries({ queryKey: ["punch-upcoming"] });
      qc.invalidateQueries({ queryKey: ["tasks"] });
      qc.invalidateQueries({ queryKey: ["notifications"] });
      toast.success(tr("Tarefa recusada. O gestor foi notificado."));
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // O mapa acima pode ainda não conter o cliente quando um ponto já estava
  // aberto antes da troca/atualização da empresa ativa. Busca apenas o cliente
  // da tarefa em andamento como fallback, sem alterar o registro da tarefa.
  const openClientId = openTask?.client_id ?? null;
  const { data: openClient } = useQuery({
    queryKey: ["punch-open-client", openClientId],
    queryFn: async () => {
      if (!openClientId) return null as { name: string } | null;
      const { data, error } = await (supabase.from("clients" as never) as any)
        .select("name")
        .eq("id", openClientId)
        .maybeSingle();
      if (error) throw error;
      return (data ?? null) as { name: string } | null;
    },
    enabled: !!openClientId && !clientsMap?.[openClientId],
  });

  const openClientName =
    (openClientId ? (clientsMap?.[openClientId] ?? openClient?.name) : undefined) ??
    openEntrySummary?.client_name ??
    undefined;

  // Histórico recente
  const { data: history } = useQuery({
    queryKey: ["punch-history", user?.id, isManager, currentCompanyId],
    queryFn: async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let q: any = (supabase.from("time_entries" as any) as any)
        .select("*, tasks(title, client_id, scheduled_for, scheduled_end)")
        .not("ended_at", "is", null)
        .order("ended_at", { ascending: false })
        .limit(15);
      if (!isManager) q = q.eq("user_id", user!.id);
      else if (currentCompanyId) q = q.eq("company_id", currentCompanyId);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as (TimeEntryRow & {
        tasks: {
          title: string;
          client_id?: string | null;
          scheduled_for: string | null;
          scheduled_end: string | null;
        } | null;
      })[];
    },
    enabled: !!user,
  });
  // 15/12/2026: relatório de entrega também depois de concluir a tarefa.
  const { data: historyDelivery } = useDeliveryStatus(
    (history ?? []).map((h) => h.task_id).filter((id): id is string => !!id),
  );
  const historyTz = useCompanyTimeZone();

  // Realtime: APENAS sincroniza UI.
  useEffect(() => {
    if (!user) return;
    const ch = supabase
      .channel(`user:${user.id}:punch-ui-sync`)
      .on("postgres_changes", { event: "*", schema: "public", table: "time_entries" }, () => {
        qc.invalidateQueries({ queryKey: ["punch-open"] });
        qc.invalidateQueries({ queryKey: ["punch-open-task"] });
        qc.invalidateQueries({ queryKey: ["punch-open-summary"] });
        qc.invalidateQueries({ queryKey: ["punch-history"] });
        qc.invalidateQueries({ queryKey: ["punch-upcoming"] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "tasks" }, () => {
        qc.invalidateQueries({ queryKey: ["punch-upcoming"] });
        qc.invalidateQueries({ queryKey: ["punch-open-task"] });
        qc.invalidateQueries({ queryKey: ["punch-open-summary"] });
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(ch);
    };
  }, [user?.id, qc]);

  const pauseMut = useMutation({
    mutationFn: async () => {
      if (!openEntry) throw new Error(tr("Sem ponto aberto."));
      const res = await punch.run({
        op: "pause",
        entryId: openEntry.id,
        neverBlockOnGps: true,
      });
      handleV2Toast(res);
      if (!res.success) throw new Error(res.code);
      applyOfflineToScreen(res);
      return res;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["punch-open"] }),
  });
  const resumeMut = useMutation({
    mutationFn: async () => {
      if (!openEntry) throw new Error(tr("Sem ponto aberto."));
      const res = await punch.run({
        op: "resume",
        entryId: openEntry.id,
        neverBlockOnGps: true,
      });
      handleV2Toast(res);
      if (!res.success) throw new Error(res.code);
      applyOfflineToScreen(res);
      return res;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["punch-open"] });
      qc.invalidateQueries({ queryKey: ["punch-open-pauses"] });
    },
  });
  const endMut = useMutation({
    mutationFn: async ({ note }: { note: string }) => {
      if (!openEntry || !openTask) throw new Error(tr("Sem tarefa em andamento."));
      // 1) Fecha o time_entry via v2 (grava geopoint + política de geofencing).
      const res = await punch.run({
        op: "stop",
        entryId: openEntry.id,
        offlineExtra: { complete_task: true, completion_note: note },
      });
      handleV2Toast(res);
      if (!res.success) throw new Error(res.code);
      // Sem rede: o fim, a conclusão da tarefa e a observação seguem juntos na fila.
      if (applyOfflineToScreen(res)) return { res, noteSaved: true };
      // 2) Auditoria pós-parada (não bloqueia).
      void punch.run({ op: "departure", entryId: openEntry.id, neverBlockOnGps: true });
      // 3) Transiciona a tarefa (regra de tarefa continua em `task_transition`).
      await transitionTask(openTask.id, "concluir");
      let noteSaved = true;
      if (note.trim()) {
        try {
          await addTaskCompletionNote(openTask.id, note);
        } catch (error) {
          noteSaved = false;
          console.error("[task-completion-note] failed after punch stop", { taskId: openTask.id, error });
        }
      }
      return { res, noteSaved };
    },
    onSuccess: ({ noteSaved }) => {
      setCompletionDialogOpen(false);
      setCompletionNote("");
      qc.invalidateQueries({ queryKey: ["punch-open"] });
      qc.invalidateQueries({ queryKey: ["punch-history"] });
      qc.invalidateQueries({ queryKey: ["punch-upcoming"] });
      qc.invalidateQueries({ queryKey: ["tasks"] });
      qc.invalidateQueries({ queryKey: ["notifications"] });
      if (noteSaved) toast.success(tr("Tarefa concluída"));
      else toast.warning(tr("Tarefa concluída, mas a observação não foi salva."));
    },
    onError: (error: Error) => {
      toast.error(error.message || "Não foi possível concluir a tarefa.");
    },
    // Atualiza a folha mesmo quando a transição da tarefa falhar depois do stop.
    // O ponto já pode ter sido fechado pela RPC e não deve ficar visível como aberto.
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ["punch-open"] });
      void qc.invalidateQueries({ queryKey: ["punch-history"] });
      void qc.invalidateQueries({ queryKey: ["punch-upcoming"] });
      void qc.invalidateQueries({ queryKey: ["tasks"] });
    },
  });
  const startMut = useMutation({
    mutationFn: async (taskId: string) => {
      const res = await punch.run({ op: "start", taskId });
      // Ponto anterior em aberto → não deixar o funcionário preso num toast:
      // abre o fluxo oficial de Recuperação de Ponto Aberto.
      if (!res.success && res.code === "ENTRY_ALREADY_OPEN") {
        setRecoveryAttemptedTaskId(taskId);
        setRecoveryOpen(true);
        void qc.invalidateQueries({ queryKey: ["punch-open"] });
        void qc.invalidateQueries({ queryKey: ["punch-open-task"] });
        throw new Error("ENTRY_ALREADY_OPEN");
      }
      handleV2Toast(res);
      if (!res.success) throw new Error(res.message ?? res.code);
      applyOfflineToScreen(res, (upcoming ?? []).find((t) => t.id === taskId) ?? null);
      return res;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["punch-open"] });
      qc.invalidateQueries({ queryKey: ["punch-upcoming"] });
      qc.invalidateQueries({ queryKey: ["tasks"] });
    },
    onError: () => {
      // Ex.: ENTRY_ALREADY_OPEN — recarrega o ponto aberto para a UI
      // mostrar imediatamente a tarefa que precisa ser finalizada.
      qc.invalidateQueries({ queryKey: ["punch-open"] });
      qc.invalidateQueries({ queryKey: ["punch-open-task"] });
    },
  });
  const manualStartMut = useMutation({
    mutationFn: async ({ taskId, startedAt }: { taskId: string; startedAt: string }) => {
      const entry = await punchEmployeeManualStart(taskId, localInputToIso(startedAt));
      toast.success(tr("Entrada manual registrada."));
      return entry;
    },
    onSuccess: () => {
      setManualStartTask(null);
      qc.invalidateQueries({ queryKey: ["punch-open"] });
      qc.invalidateQueries({ queryKey: ["punch-upcoming"] });
      qc.invalidateQueries({ queryKey: ["tasks"] });
    },
  });
  const manualEndMut = useMutation({
    mutationFn: async ({
      entryId,
      endedAt,
      reason,
      note,
    }: {
      entryId: string;
      endedAt: string;
      reason?: string;
      note: string;
    }) => {
      if (!openEntry) {
        throw new Error(tr("Sem ponto aberto."));
      }
      if (isLocalEntryId(entryId)) {
        throw new Error(tr("Este ponto foi iniciado sem rede. Conclua-o pelo botão de concluir; o envio é feito quando a rede voltar."));
      }
      const entry = await punchEmployeeManualEnd(entryId, localInputToIso(endedAt), true, reason);
      let noteSaved = true;
      if (note.trim() && openTask) {
        try {
          await addTaskCompletionNote(openTask.id, note);
        } catch (error) {
          noteSaved = false;
          console.error("[task-completion-note] failed after manual punch end", { taskId: openTask.id, error });
        }
      }
      return { entry, noteSaved };
    },
    onSuccess: ({ noteSaved }) => {
      setManualEndOpen(false);
      setManualEndReason("");
      setManualCompletionNote("");
      qc.invalidateQueries({ queryKey: ["punch-open"] });
      qc.invalidateQueries({ queryKey: ["punch-upcoming"] });
      qc.invalidateQueries({ queryKey: ["punch-history"] });
      qc.invalidateQueries({ queryKey: ["tasks"] });
      qc.invalidateQueries({ queryKey: ["notifications"] });
      if (noteSaved) toast.success(tr("Saida manual registrada."));
      else toast.warning(tr("Saida manual registrada, mas a observação não foi salva."));
    },
    onError: (error: Error) => {
      toast.error(error.message || "Não foi possível finalizar o ponto.");
    },
  });
  const requestAuthMut = useMutation({
    mutationFn: (taskId: string) => requestTaskAuthorization(taskId),
    onSuccess: () => {
      toast.success(tr("Solicitação enviada ao gestor"));
      qc.invalidateQueries({ queryKey: ["punch-upcoming"] });
      qc.invalidateQueries({ queryKey: ["tasks"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const state = openEntry ? punchState(openEntry) : "encerrado";
  const liveSec = openEntry ? effectiveSecondsNow(openEntry) : 0;

  // Decide qual ação executar ao clicar em "Iniciar/Bater entrada".
  // Aviso: bater o ponto numa tarefa que não é de hoje (dia anterior ou posterior).
  const [offDayTask, setOffDayTask] = useState<TaskRow | null>(null);
  // Ticket 165: se houver uma tarefa do mesmo cliente para hoje, sugere-a.
  const todayAlternative = offDayTask
    ? sameClientTaskToday(offDayTask, (upcoming ?? []) as TaskRow[])
    : null;
  const handleStart = (t: TaskRow) => {
    if (offDayInfo(t)) {
      setOffDayTask(t);
      return;
    }
    startAfterChecks(t);
  };

  const startAfterChecks = (t: TaskRow) => {
    const mode = effectiveMode(t);
    if (mode === "ambos") {
      setModeChoice(t);
      return;
    }
    if (mode === "manual") {
      setManualStartTask(t);
      setManualStartAt(manualDefaultDateTime(t));
      return;
    }
    startMut.mutate(t.id);
  };

  const openTaskMode = openTask ? effectiveMode(openTask) : "automatico";
  const isManualOpenTask = openTaskMode === "manual" || openEntry?.notes === "Apontamento manual pelo funcionario";
  const manualStartingId = manualStartMut.variables?.taskId ?? null;

  function openManualEndDialog() {
    if (!openEntry || !openTask) return;
    setManualEndAt(defaultRecoveryEndInput(openEntry.started_at));
    setManualEndReason("");
    setManualCompletionNote("");
    setManualEndOpen(true);
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight">{tr("Registar ponto")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {tr("Sua central operacional do dia. Inicie, pause e conclua tarefas em um clique.")}
          </p>
        </div>
        {isManager && (
          <Button asChild size="sm" className="shrink-0">
            <Link to="/app/tarefas">
              <Plus className="mr-1 h-4 w-4" /> {tr("Nova tarefa")}
            </Link>
          </Button>
        )}
      </div>

      <OfflinePunchBanner offline={offline} />

      <OffDayPunchDialog
        info={offDayTask ? offDayInfo(offDayTask) : null}
        taskLabel={
          (offDayTask?.client_id ? clientsMap?.[offDayTask.client_id] : undefined) || offDayTask?.title || "Tarefa"
        }
        todayTaskLabel={todayAlternative ? todayAlternative.title || "Tarefa de hoje" : null}
        onCancel={() => setOffDayTask(null)}
        onConfirm={() => {
          const t = offDayTask;
          setOffDayTask(null);
          if (t) startAfterChecks(t);
        }}
        onUseToday={() => {
          const t = todayAlternative;
          setOffDayTask(null);
          if (t) startAfterChecks(t);
        }}
      />

      {/* === CENTRAL OPERACIONAL === */}
      {openEntry && openTask ? (
        <ActiveTaskCard
          entry={openEntry}
          task={openTask}
          clientName={openClientName}
          liveSec={liveSec}
          state={state}
          mode={openTaskMode}
          onPause={() => pauseMut.mutate()}
          onResume={() => resumeMut.mutate()}
          onComplete={() => (isManualOpenTask ? openManualEndDialog() : setCompletionDialogOpen(true))}
          onManualEnd={() => openManualEndDialog()}
          pausing={pauseMut.isPending}
          resuming={resumeMut.isPending}
          ending={endMut.isPending}
          manualEnding={manualEndMut.isPending}
        />
      ) : (
        <UpcomingTasks
          tasks={upcoming ?? []}
          clientsMap={clientsMap ?? {}}
          isManager={isManager}
          currentUserId={user?.id ?? null}
          effectiveMode={effectiveMode}
          onStart={handleStart}
          starting={startMut.isPending || manualStartMut.isPending}
          startingId={startMut.variables ?? manualStartingId}
          onRequestAuth={(id) => requestAuthMut.mutate(id)}
          requestingAuth={requestAuthMut.isPending}
          requestingAuthId={requestAuthMut.variables ?? null}
          canMarkAbsent={isManager || !!user?.id}
          onMarkAbsent={(id) => {
            const target = (upcoming ?? []).find((t) => t.id === id);
            if (target) setAbsenceTarget(target);
          }}
          markingAbsent={false}
          markingAbsentId={null}
          onCancelTask={(t) => setCancelTarget(t)}
          onRefuseTask={(t) => setRefuseTarget(t)}
          onArchiveTask={(t) => setArchiveTarget(t)}
        />
      )}

      {/* === HISTÓRICO === */}
      <section className="rounded-2xl border border-border bg-card">
        <div className="border-b border-border px-5 py-3 text-sm font-medium">
          {isManager ? tr("Histórico recente da equipe") : tr("Seu histórico recente")}
        </div>
        {(history ?? []).length === 0 ? (
          <div className="px-5 py-10 text-center text-sm text-muted-foreground">{tr("Sem registros encerrados ainda.")}</div>
        ) : (
          <ul className="divide-y divide-border">
            {(history ?? []).map((h) => (
              <li key={h.id} className="grid grid-cols-12 items-center gap-3 px-5 py-3 text-sm">
                <div className="col-span-7 min-w-0">
                  <div className="truncate font-semibold">
                    {(h.tasks?.client_id ? clientsMap?.[h.tasks.client_id] : undefined) || h.tasks?.title || tr("Tarefa")}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {new Date(h.started_at).toLocaleString()} →{" "}
                    {h.ended_at ? new Date(h.ended_at).toLocaleTimeString() : "—"}
                  </div>
                  {startedLateMinutes({
                    scheduled_for: h.tasks?.scheduled_for,
                    started_at: h.started_at,
                  }) != null && (
                    <span className="mt-1 inline-flex items-center gap-1 rounded bg-destructive/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-destructive">
                      <AlertCircle className="h-3 w-3" /> {tr("Início com atraso ·")}{" "}
                      {formatStartedLateMinutes(
                        startedLateMinutes({
                          scheduled_for: h.tasks?.scheduled_for,
                          started_at: h.started_at,
                        })!,
                      )}
                    </span>
                  )}
                  {h.task_id && (
                    <DeliveryReportButton
                      className="mt-2 h-9 w-full text-xs sm:w-auto"
                      taskId={h.task_id}
                      companyId={h.company_id}
                      clientName={
                        (h.tasks?.client_id ? clientsMap?.[h.tasks.client_id] : undefined) || h.tasks?.title || tr("Tarefa")
                      }
                      employeeName={
                        (companyMembers ?? []).find((m) => m.id === h.user_id)?.full_name ??
                        (h.user_id === user?.id ? (user?.email ?? "") : "")
                      }
                      timeZone={historyTz}
                      canFill={!!user?.id && h.user_id === user.id}
                      isManager={isManager || isSuperAdmin}
                      status={historyDelivery?.[h.task_id]}
                    />
                  )}
                </div>
                <div className="col-span-2 text-xs text-muted-foreground">{h.paused_at ? tr("c/ pausa") : tr("s/ pausa")}</div>
                <div className="col-span-3 text-right font-mono text-sm">
                  {formatDuration(h.effective_minutes ?? 0)}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Recuperação de Ponto Aberto */}
      <OpenPunchRecoveryDialog
        open={recoveryOpen}
        onOpenChange={(o) => {
          setRecoveryOpen(o);
          if (!o) setRecoveryAttemptedTaskId(null);
        }}
        mode="employee"
        entry={recoveryEntry ?? null}
        attemptedTaskId={recoveryAttemptedTaskId}
        onGoToEntry={() => {
          qc.invalidateQueries({ queryKey: ["punch-open"] });
          qc.invalidateQueries({ queryKey: ["punch-open-task"] });
          if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        onResolved={() => {
          qc.invalidateQueries({ queryKey: ["punch-open"] });
          qc.invalidateQueries({ queryKey: ["punch-open-task"] });
          qc.invalidateQueries({ queryKey: ["punch-history"] });
          qc.invalidateQueries({ queryKey: ["punch-upcoming"] });
          qc.invalidateQueries({ queryKey: ["tasks"] });
          toast.info(tr("Ponto anterior encerrado. Toque em “Iniciar tarefa” para começar a próxima."));
        }}
      />

      {/* ADR-036 — cancelamento com motivo e arquivamento manual */}
      <RefuseTaskDialog
        task={refuseTarget}
        clientName={refuseTarget?.client_id ? clientsMap?.[refuseTarget.client_id] : undefined}
        open={!!refuseTarget}
        onOpenChange={(o) => !o && setRefuseTarget(null)}
        pending={refuseTask.isPending}
        onConfirm={(payload) => refuseTask.mutate(payload)}
      />
      <CancelTaskDialog
        task={cancelTarget}
        clientName={cancelTarget?.client_id ? clientsMap?.[cancelTarget.client_id] : undefined}
        open={!!cancelTarget}
        onOpenChange={(o) => !o && setCancelTarget(null)}
        onOpenPunch={() => setRecoveryOpen(true)}
        onDone={() => {
          qc.invalidateQueries({ queryKey: ["punch-upcoming"] });
          qc.invalidateQueries({ queryKey: ["tasks"] });
        }}
      />
      <ArchiveTaskDialog
        task={archiveTarget}
        open={!!archiveTarget}
        onOpenChange={(o) => !o && setArchiveTarget(null)}
        onOpenPunch={() => setRecoveryOpen(true)}
        onDone={() => {
          qc.invalidateQueries({ queryKey: ["punch-upcoming"] });
          qc.invalidateQueries({ queryKey: ["tasks"] });
        }}
      />
      <MarkAbsentDialog
        task={absenceTarget}
        clientName={absenceTarget?.client_id ? clientsMap?.[absenceTarget.client_id] : undefined}
        open={!!absenceTarget}
        onOpenChange={(o) => !o && setAbsenceTarget(null)}
        onDone={() => {
          setAbsenceTarget(null);
          qc.invalidateQueries({ queryKey: ["punch-upcoming"] });
          qc.invalidateQueries({ queryKey: ["tasks"] });
        }}
      />

      {/* Dialog de escolha de método (modo "ambos") */}
      <Dialog open={!!modeChoice} onOpenChange={(o) => !o && setModeChoice(null)}>
        <DialogContent size="sm">
          <ModalHeader
            icon={Timer}
            title={tr("Como deseja registrar?")}
            description={tr("Esta empresa permite ambos os modos. Escolha como abrir o ponto para esta tarefa.")}
          />
          <ModalBody>
            <div className="grid gap-2">
              <Button
                size="lg"
                className="h-14 justify-start"
                onClick={() => {
                  if (!modeChoice) return;
                  startMut.mutate(modeChoice.id);
                  setModeChoice(null);
                }}
              >
                <Zap className="mr-2 h-5 w-5" />
                <div className="text-left">
                  <div className="text-sm font-semibold">{tr("Automático")}</div>
                  <div className="text-xs opacity-80">{tr("Inicia tarefa e abre o ponto em um clique.")}</div>
                </div>
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="h-14 justify-start"
                onClick={() => {
                  if (!modeChoice) return;
                  setManualStartTask(modeChoice);
                  setManualStartAt(manualDefaultDateTime(modeChoice));
                  setModeChoice(null);
                }}
              >
                <Hand className="mr-2 h-5 w-5" />
                <div className="text-left">
                  <div className="text-sm font-semibold">{tr("Manual")}</div>
                  <div className="text-xs opacity-80">{tr("Bater entrada/saída manualmente durante a tarefa.")}</div>
                </div>
              </Button>
            </div>
          </ModalBody>
        </DialogContent>
      </Dialog>

      <Dialog open={!!manualStartTask} onOpenChange={(o) => !o && setManualStartTask(null)}>
        <DialogContent size="sm">
          <ModalHeader
            icon={LogInIcon}
            title={tr("Registrar entrada manual")}
            description={tr("Informe o horário real de entrada para iniciar esta tarefa manualmente.")}
          />
          <ModalBody>
            <form
              id="manual-start-form"
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (!manualStartTask || !manualStartAt) return;
                manualStartMut.mutate({ taskId: manualStartTask.id, startedAt: manualStartAt });
              }}
            >
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="manual-start-at">
                  {tr("Hora de entrada")}
                </label>
                <Input
                  id="manual-start-at"
                  type="datetime-local"
                  value={manualStartAt}
                  onChange={(e) => setManualStartAt(e.target.value)}
                  required
                />
              </div>
            </form>
          </ModalBody>
          <ModalFooter>
            <Button variant="outline" onClick={() => setManualStartTask(null)} disabled={manualStartMut.isPending}>
              {tr("Cancelar")}
            </Button>
            <Button type="submit" form="manual-start-form" disabled={manualStartMut.isPending}>
              <LogIn className="mr-2 h-4 w-4" />
              {manualStartMut.isPending ? tr("Registrando...") : tr("Iniciar manual")}
            </Button>
          </ModalFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={manualEndOpen} onOpenChange={setManualEndOpen}>
        <DialogContent size="sm">
          <ModalHeader
            icon={LogOut}
            title={tr("Finalizar ponto manual")}
            description={tr("Informe o horário real de saída. A tarefa será concluída com este apontamento.")}
          />
          <ModalBody>
            <form
              id="manual-end-form"
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (!openEntry || !manualEndAt) return;
                const reason = manualEndReason.trim();
                manualEndMut.mutate({
                  entryId: openEntry.id,
                  endedAt: manualEndAt,
                  reason: reason || undefined,
                  note: manualCompletionNote,
                });
              }}
            >
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="manual-end-at">
                  {tr("Hora de saída")}
                </label>
                <Input
                  id="manual-end-at"
                  type="datetime-local"
                  value={manualEndAt}
                  onChange={(e) => setManualEndAt(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="manual-end-reason">
                  {tr("Observação (opcional)")}
                </label>
                <Textarea
                  id="manual-end-reason"
                  value={manualEndReason}
                  onChange={(e) => setManualEndReason(e.target.value)}
                  rows={3}
                  maxLength={500}
                  placeholder={tr("Ex.: esqueci de bater saída ontem; horário correto confirmado com o gestor.")}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="manual-completion-note">
                  {tr("Observação da conclusão (opcional)")}
                </label>
                <Textarea
                  id="manual-completion-note"
                  value={manualCompletionNote}
                  onChange={(e) => setManualCompletionNote(e.target.value)}
                  rows={3}
                  maxLength={2000}
                  placeholder={tr("Ex.: cliente solicitou algo adicional, houve algum problema, material em falta...")}
                />
              </div>
            </form>
          </ModalBody>
          <ModalFooter>
            <Button variant="outline" onClick={() => setManualEndOpen(false)} disabled={manualEndMut.isPending}>
              {tr("Cancelar")}
            </Button>
            <Button type="submit" form="manual-end-form" disabled={manualEndMut.isPending}>
              <LogOut className="mr-2 h-4 w-4" />
              {manualEndMut.isPending ? tr("Finalizando...") : tr("Finalizar manual")}
            </Button>
          </ModalFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={completionDialogOpen}
        onOpenChange={(open) => {
          if (!open && !endMut.isPending) {
            setCompletionDialogOpen(false);
            setCompletionNote("");
          }
        }}
      >
        <DialogContent size="sm">
          <ModalHeader
            icon={Square}
            title={tr("Concluir tarefa")}
            description={tr("Registre uma observação opcional sobre a conclusão.")}
          />
          <ModalBody>
            <form
              id="punch-completion-form"
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                endMut.mutate({ note: completionNote });
              }}
            >
              <div className="rounded-md border border-border bg-muted/40 px-3 py-2 text-sm font-medium">
                {(openTask?.client_id ? clientsMap?.[openTask.client_id] : undefined) || openTask?.title || tr("Tarefa")}
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="punch-completion-note">
                  {tr("Observação da conclusão (opcional)")}
                </label>
                <Textarea
                  id="punch-completion-note"
                  value={completionNote}
                  onChange={(e) => setCompletionNote(e.target.value)}
                  rows={4}
                  maxLength={2000}
                  placeholder={tr("Ex.: cliente solicitou algo adicional, houve algum problema, material em falta...")}
                />
              </div>
            </form>
          </ModalBody>
          <ModalFooter>
            <Button
              type="button"
              variant="outline"
              disabled={endMut.isPending}
              onClick={() => setCompletionDialogOpen(false)}
            >
              {tr("Cancelar")}
            </Button>
            <Button type="submit" form="punch-completion-form" disabled={endMut.isPending}>
              <Square className="mr-2 h-4 w-4" />
              {endMut.isPending ? tr("Concluindo...") : tr("Concluir tarefa")}
            </Button>
          </ModalFooter>
        </DialogContent>
      </Dialog>

      <PunchFlowOverlay state={punch.state} onSubmit={punch.submitJustification} onCancel={punch.cancelJustification} />
    </div>
  );
}

function ActiveTaskCard({
  entry,
  task,
  clientName,
  liveSec,
  state,
  mode,
  onPause,
  onResume,
  onComplete,
  onManualEnd,
  pausing,
  resuming,
  ending,
  manualEnding,
}: {
  entry: TimeEntryRow;
  task: TaskRow;
  clientName?: string;
  liveSec: number;
  state: "aberto" | "pausado" | "encerrado";
  mode: PunchMode;
  onPause: () => void;
  onResume: () => void;
  onComplete: () => void;
  onManualEnd: () => void;
  pausing: boolean;
  resuming: boolean;
  ending: boolean;
  manualEnding: boolean;
}) {
  const isManualEntry = mode === "manual" || entry.notes === "Apontamento manual pelo funcionario";
  const useManualExit = isManualEntry;
  const activeInstructions = usePunchClientInstructions(task.client_id ? [task.client_id] : []);
  // SUP-2026-000242: também durante a tarefa — morada do cliente e colegas
  // (os anexos já aparecem em "Documentos operacionais", no fim do cartão).
  const activeAddresses = useClientAddresses(task.client_id ? [task.client_id] : []);
  const { colleaguesByTask: activeColleagues } = useTaskWorkInfo([task.id]);
  // 15/12/2026: relatório de entrega (fotos antes/depois + assinatura do supervisor).
  const { user: authUser, isManager: authIsManager, isSuperAdmin: authIsSuper } = useAuth();
  const deliveryTz = useCompanyTimeZone();
  const { data: deliveryStatus } = useDeliveryStatus([task.id]);
  const { data: myName } = useQuery({
    queryKey: ["delivery-my-name", authUser?.id],
    enabled: !!authUser?.id && !!deliveryStatus?.[task.id]?.required,
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("full_name").eq("id", authUser!.id).maybeSingle();
      return (data?.full_name as string | null) ?? null;
    },
  });

  // SUP-286: em pausa, mostra a hora em que a pausa começou e há quanto tempo dura.
  const [pauseNow, setPauseNow] = useState(() => Date.now());
  useEffect(() => {
    if (state !== "pausado") return;
    setPauseNow(Date.now());
    const id = window.setInterval(() => setPauseNow(Date.now()), 15000);
    return () => window.clearInterval(id);
  }, [state]);
  // 12/11/2026: depois de retomar, mostra ao lado do tempo as pausas já feitas.
  const canListPauses =
    state === "aberto" &&
    !isLocalEntryId(entry.id) &&
    (!!entry.resumed_at || Number(entry.prior_pause_seconds ?? 0) > 0);
  const { data: pauseRows } = useQuery({
    queryKey: ["punch-open-pauses", entry.id, entry.paused_at, entry.resumed_at],
    enabled: canListPauses,
    queryFn: async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase.from("time_entry_pauses" as never) as any)
        .select("time_entry_id, paused_at, resumed_at")
        .eq("time_entry_id", entry.id);
      if (error) throw error;
      return (data ?? []) as PauseRow[];
    },
  });
  const donePauses = canListPauses ? finishedPauses(entry, pauseRows) : [];
  const pausedAtMs = state === "pausado" && entry.paused_at ? new Date(entry.paused_at).getTime() : NaN;
  const hasPauseStart = Number.isFinite(pausedAtMs);
  const pauseElapsedMin = hasPauseStart ? Math.max(0, Math.floor((pauseNow - pausedAtMs) / 60000)) : 0;
  const pauseElapsedLabel =
    pauseElapsedMin < 60
      ? `${pauseElapsedMin} min`
      : `${Math.floor(pauseElapsedMin / 60)} h ${String(pauseElapsedMin % 60).padStart(2, "0")} min`;
  const pausedAtLabel = hasPauseStart
    ? new Date(pausedAtMs).toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" })
    : "";

  return (
    <section className="min-w-0 overflow-hidden rounded-2xl border border-primary/30 bg-gradient-to-br from-primary/10 via-card to-card shadow-lg">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-b border-border/60 px-4 py-3 text-xs font-medium uppercase tracking-wide text-primary-ink sm:px-5">
        <span>{tr("Tarefa em andamento")}</span>
        <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] tracking-normal">
          {mode === "manual" ? (
            <Hand className="h-3 w-3" />
          ) : mode === "ambos" ? (
            <Hand className="h-3 w-3" />
          ) : (
            <Zap className="h-3 w-3" />
          )}
          {PUNCH_MODE_LABELS[mode]}
        </span>
      </div>
      <div className="min-w-0 space-y-5 p-4 sm:p-6">
        <div>
          <h2 className="break-words font-display text-2xl font-semibold leading-tight sm:text-3xl">
            {clientName || task.title}
          </h2>
          <ClientAddressBlock info={task.client_id ? activeAddresses[task.client_id] : undefined} />
          <TaskWorkInfo colleagues={activeColleagues[task.id]} />
          <ClientInstructionsToggle text={task.client_id ? activeInstructions[task.client_id] : undefined} />
          <DeliveryReportButton
            className="mt-3 w-full sm:w-auto"
            taskId={task.id}
            companyId={task.company_id}
            clientName={clientName || task.title}
            employeeName={myName ?? authUser?.email ?? ""}
            timeZone={deliveryTz}
            canFill={!!authUser?.id && task.assigned_to === authUser.id}
            isManager={authIsManager || authIsSuper}
            status={deliveryStatus?.[task.id]}
          />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_TONE[task.status]}`}>
              {tr(STATUS_LABELS[task.status])}
            </span>
            {task.scheduled_for && (
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                <ClockIcon className="h-3 w-3" />
                {formatWallTime(task.scheduled_for)}
              </span>
            )}
            <span className="text-xs text-muted-foreground">
              {tr("iniciado às")} {new Date(entry.started_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </span>
          </div>
        </div>

        {/* Cronômetro */}
        {isManualEntry ? (
          <div className="rounded-xl bg-background/60 px-4 py-5 text-center">
            <div className="text-[11px] uppercase tracking-widest text-muted-foreground">{tr("Entrada manual registrada")}</div>
            <div className="mt-1 font-display text-3xl font-semibold">
              {new Date(entry.started_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center rounded-xl bg-background/60 py-6">
            <div className="text-[11px] uppercase tracking-widest text-muted-foreground">{tr("Tempo efetivo")}</div>
            <div className="flex max-w-full items-center justify-center gap-3 sm:gap-5">
              <div className="min-w-0 break-all font-display text-5xl font-semibold tabular-nums sm:text-6xl">
                {formatHMS(liveSec)}
              </div>
              {donePauses.length > 0 && (
                <div
                  className="shrink-0 border-l border-border pl-3 text-left text-xs leading-5 sm:pl-4 sm:text-sm"
                  data-testid="done-pauses"
                >
                  <div className="font-medium text-muted-foreground">{tr("Pausa")}</div>
                  {donePauses.map((p, i) => (
                    <div key={i} className="whitespace-nowrap tabular-nums">
                      <span className="text-muted-foreground">{i + 1}ª</span>{" "}
                      {formatPauseSeconds(p.seconds)}
                    </div>
                  ))}
                </div>
              )}
            </div>
            {state === "pausado" && (
              <div className="mt-2 inline-flex items-center gap-1 rounded-full bg-warning/15 px-2.5 py-1 text-xs font-medium text-warning-foreground">
                <Coffee className="h-3 w-3" /> {tr("Em pausa")}
                {hasPauseStart && (
                  <span data-testid="pause-since">
                    {" "}
                    desde {pausedAtLabel} {tr("· há")} {pauseElapsedLabel}
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        {/* Ações grandes */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {!useManualExit && state === "aberto" && (
            <Button
              size="lg"
              variant="outline"
              className="h-14 min-w-0 text-sm sm:text-base"
              disabled={pausing}
              onClick={onPause}
            >
              <Pause className="mr-2 h-5 w-5" /> {tr("Pausa almoço")}
            </Button>
          )}
          {!useManualExit && state === "pausado" && (
            <Button size="lg" variant="outline" className="h-14 text-base" disabled={resuming} onClick={onResume}>
              <Play className="mr-2 h-5 w-5" /> {tr("Retorno almoço")}
            </Button>
          )}
          {useManualExit && state !== "encerrado" && (
            <Button
              size="lg"
              variant="outline"
              className="h-14 min-w-0 text-sm sm:text-base"
              disabled={manualEnding}
              onClick={onManualEnd}
            >
              <LogOut className="mr-2 h-5 w-5" /> {tr("Finalizar")}
            </Button>
          )}
          {!useManualExit && (
            <Button size="lg" className="h-14 min-w-0 text-sm sm:col-span-2" disabled={ending} onClick={onComplete}>
              <Square className="mr-2 h-5 w-5" /> {tr("Concluir tarefa")}
            </Button>
          )}
        </div>

        <div className="rounded-xl border border-border/60 bg-background/40 p-4">
          <TaskDocuments taskId={task.id} companyId={task.company_id} canManage={false} />
        </div>
      </div>
    </section>
  );
}

function UpcomingTasks({
  tasks,
  clientsMap,
  isManager,
  currentUserId,
  effectiveMode,
  onStart,
  starting,
  startingId,
  onRequestAuth,
  requestingAuth,
  requestingAuthId,
  canMarkAbsent,
  onMarkAbsent,
  markingAbsent,
  markingAbsentId,
  onCancelTask,
  onRefuseTask,
  onArchiveTask,
}: {
  tasks: TaskRow[];
  clientsMap: Record<string, string>;
  isManager: boolean;
  currentUserId: string | null;
  effectiveMode: (t: Pick<TaskRow, "punch_mode_override">) => PunchMode;
  onStart: (t: TaskRow) => void;
  starting: boolean;
  startingId: string | null;
  onRequestAuth: (id: string) => void;
  requestingAuth: boolean;
  requestingAuthId: string | null;
  canMarkAbsent: boolean;
  onMarkAbsent: (id: string) => void;
  markingAbsent: boolean;
  markingAbsentId: string | null;
  onCancelTask: (t: TaskRow) => void;
  onRefuseTask: (t: TaskRow) => void;
  onArchiveTask: (t: TaskRow) => void;
}) {
  // Endereço e coordenadas dos clientes das tarefas na fila (a RLS já permite ao
  // funcionário ler o cliente das tarefas atribuídas a ele).
  const clientIds = Array.from(new Set(tasks.map((t) => t.client_id).filter((id): id is string => !!id))).sort();
  const clientAddresses = useClientAddresses(clientIds);
  // SUP-2026-000242: anexos e colegas de cada tarefa da fila (uma consulta de cada).
  const { docsByTask, colleaguesByTask } = useTaskWorkInfo(tasks.map((t) => t.id));
  const clientInstructions = usePunchClientInstructions(clientIds);

  if (tasks.length === 0) {
    return (
      <section className="rounded-2xl border border-border bg-card p-8 text-center">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-muted text-muted-foreground">
          <ClockIcon className="h-6 w-6" />
        </div>
        <h2 className="mt-4 font-display text-xl font-semibold">{tr("Sem tarefas pendentes")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {isManager
            ? tr("Nenhuma tarefa pendente na empresa. Crie uma nova para começar a operação.")
            : tr("Você está livre. Quando uma nova tarefa for atribuída, ela aparecerá aqui.")}
        </p>
        {isManager && (
          <Button asChild size="lg" className="mt-5">
            <Link to="/app/tarefas">
              <Plus className="mr-2 h-5 w-5" /> {tr("Criar nova tarefa")}
            </Link>
          </Button>
        )}
      </section>
    );
  }

  // 26/12/2026: FOLGA REMUNERADA não tem bloqueio. Se ficou "ausente" (o
  // funcionário esqueceu-se e só bate no dia seguinte), conta como pendente:
  // aparece "Iniciar", sem pedir autorização ao gestor.
  const statusFor = (t: TaskRow) =>
    paidDayOffStatus(resolveOperationalStatus(t), t.client_id ? clientsMap[t.client_id] : null);

  // Próxima tarefa pronta para iniciar (autorizada). Caso não exista,
  // destacamos a primeira da lista (pendente, aguardando autorização)
  // para dar contexto operacional imediato.
  // Prioriza tarefa pronta para iniciar; senão a primeira da fila.
  const nextStartable =
    tasks.find((t) => {
      const status = statusFor(t);
      return status === "autorizado" || status === "pendente" || status === "atrasada" || status === "em_andamento";
    }) ?? tasks[0];
  // Fila limpa: primeiro o que exige ação; ausentes/canceladas ainda não
  // arquivadas ficam no fim, de forma compacta (ADR-036).
  const queueWeight = (t: TaskRow) => {
    const status = statusFor(t);
    return status === "ausente" || status === "cancelado" ? 1 : 0;
  };
  const rest = tasks
    .filter((t) => t.id !== nextStartable.id)
    .slice()
    .sort((a, b) => queueWeight(a) - queueWeight(b));
  const nextOperationalStatus = statusFor(nextStartable);
  const nextActionStatus = nextOperationalStatus === "atrasada" ? "pendente" : nextOperationalStatus;
  const nextIsStartable =
    nextOperationalStatus !== "ausente" &&
    (nextActionStatus === "autorizado" || nextActionStatus === "pendente" || nextActionStatus === "em_andamento");
  const nextIsAbsent = nextOperationalStatus === "ausente";
  const nextStarting = starting && startingId === nextStartable.id;
  const nextRequesting = requestingAuth && requestingAuthId === nextStartable.id;
  const nextLate = isVisuallyLate(nextStartable);
  const nextLateStartMinutes = startedLateMinutes(nextStartable);
  const nextLateLabel =
    nextLateStartMinutes !== null
      ? tr("Início com atraso · {{min}}", { min: formatStartedLateMinutes(nextLateStartMinutes) })
      : nextOperationalStatus === "atrasada" || nextLate
        ? "Atrasada"
        : null;
  const nextClient = nextStartable.client_id ? clientsMap[nextStartable.client_id] : undefined;

  return (
    <div className="space-y-4">
      {/* HERO — próxima tarefa do funcionário, ação imediata */}
      <section className="overflow-hidden rounded-2xl border border-primary/30 bg-gradient-to-br from-primary/10 via-card to-card shadow-lg">
        <div className="flex items-center justify-between border-b border-border/60 px-5 py-3">
          <span className="text-xs font-medium uppercase tracking-wide text-primary-ink">{tr("Próxima tarefa")}</span>
          {(nextStartable.scheduled_for || nextStartable.recurrence_date || nextStartable.due_at) && (
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
              <ClockIcon className="h-3 w-3" />
              {nextStartable.scheduled_for
                ? `${formatWallDate(nextStartable.scheduled_for)} · ${formatWallTime(nextStartable.scheduled_for)}`
                : `${formatWallDate(nextStartable.recurrence_date ?? nextStartable.due_at)} · Sem horario definido`}
            </span>
          )}
        </div>
        <div className="space-y-5 p-5 sm:p-6">
          <div>
            {nextStartable.priority === "urgente" && (
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${PRIORITY_TONE[nextStartable.priority] ?? PRIORITY_TONE.media}`}
                >
                  <Flame className="mr-1 h-3 w-3" />
                  {nextStartable.priority}
                </span>
              </div>
            )}
            <h2 className="mt-2 font-display text-2xl font-semibold leading-tight sm:text-3xl">
              {nextClient || nextStartable.title}
            </h2>
            <ClientAddressBlock info={nextStartable.client_id ? clientAddresses[nextStartable.client_id] : undefined} />
            <TaskWorkInfo colleagues={colleaguesByTask[nextStartable.id]} docs={docsByTask[nextStartable.id]} />
            <ClientInstructionsToggle
              text={nextStartable.client_id ? clientInstructions[nextStartable.client_id] : undefined}
            />
            {nextStartable.description && (
              <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{nextStartable.description}</p>
            )}
          </div>

          {nextIsAbsent ? (
            <div className="space-y-2">
              <div className="flex items-start gap-2 rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  {tr("Tarefa marcada como")} <b>ausente</b>{tr(". Solicite nova autorização ao gestor para retomar a execução.")}
                </span>
              </div>
              <Button
                size="lg"
                variant="outline"
                className="h-16 w-full text-base"
                disabled={nextRequesting}
                onClick={() => onRequestAuth(nextStartable.id)}
              >
                <Send className="mr-2 h-5 w-5" />
                {nextRequesting ? tr("Enviando...") : tr("Solicitar autorização")}
              </Button>
            </div>
          ) : (
            <Button
              size="lg"
              className="h-16 w-full text-base"
              disabled={!nextIsStartable || nextStarting}
              onClick={() => onStart(nextStartable)}
            >
              {effectiveMode(nextStartable) === "manual" ? (
                <>
                  <LogIn className="mr-2 h-6 w-6" /> {tr("Bater entrada")}
                </>
              ) : nextStartable.status === "em_andamento" ? (
                <>
                  <LogIn className="mr-2 h-6 w-6" /> {tr("Bater entrada")}
                </>
              ) : (
                <>
                  <Play className="mr-2 h-6 w-6" /> {tr("Iniciar tarefa")}
                </>
              )}
            </Button>
          )}
          {canMarkAbsent && (isManager || canBecomeAbsent(nextStartable)) && (
            <Button
              size="lg"
              variant="outline"
              className="h-12 w-full text-base"
              disabled={markingAbsent && markingAbsentId === nextStartable.id}
              onClick={() => onMarkAbsent(nextStartable.id)}
            >
              <UserX className="mr-2 h-5 w-5" /> {tr("Marcar falta")}
            </Button>
          )}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {currentUserId && canRefuseTask(nextStartable, { userId: currentUserId }) && (
              <Button
                size="lg"
                variant="outline"
                className="h-12 w-full text-base"
                onClick={() => onRefuseTask(nextStartable)}
              >
                <XCircle className="mr-2 h-5 w-5" /> {tr("Recusar tarefa")}
              </Button>
            )}
            {currentUserId && canCancelTask(nextStartable, { userId: currentUserId, isManager }) && (
              <Button
                size="lg"
                variant="outline"
                className="h-12 w-full text-base"
                onClick={() => onCancelTask(nextStartable)}
              >
                <Ban className="mr-2 h-5 w-5" /> {tr("Cancelar tarefa")}
              </Button>
            )}
            {((currentUserId && canArchiveBy(nextStartable, { userId: currentUserId, isManager })) ||
              nextLateLabel) && (
              <div className="flex items-center justify-center gap-2 sm:col-span-2">
                {currentUserId && canArchiveBy(nextStartable, { userId: currentUserId, isManager }) && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-8 px-3 text-xs text-muted-foreground"
                    onClick={() => onArchiveTask(nextStartable)}
                  >
                    <Archive className="mr-1.5 h-4 w-4" /> {tr("Arquivar")}
                  </Button>
                )}
                {nextLateLabel && <LateBadge label={nextLateLabel} />}
              </div>
            )}
          </div>
        </div>
      </section>

      {rest.length > 0 && (
        <section className="rounded-2xl border border-border bg-card">
          <div className="flex items-center justify-between border-b border-border px-5 py-3">
            <div className="text-sm font-medium">{tr("Depois")}</div>
            <div className="text-xs text-muted-foreground">{rest.length} {tr("na fila")}</div>
          </div>
          <ul className="divide-y divide-border">
            {rest.map((t) => {
              const late = isVisuallyLate(t);
              const lateStartMinutes = startedLateMinutes(t);
              const operationalStatus = statusFor(t);
              const lateLabel =
                lateStartMinutes !== null
                  ? tr("Início atrasado · {{min}}", { min: formatStartedLateMinutes(lateStartMinutes) })
                  : operationalStatus === "atrasada" || late
                    ? "Atrasada"
                    : null;
              const clientAddress = t.client_id ? clientAddresses[t.client_id] : undefined;
              const isStarting = starting && startingId === t.id;
              const clientName = t.client_id ? clientsMap[t.client_id] : undefined;
              const tMode = effectiveMode(t);
              const isOwn = !!currentUserId && t.assigned_to === currentUserId;
              const actionStatus = operationalStatus === "atrasada" ? "pendente" : operationalStatus;
              const canStart =
                operationalStatus !== "ausente" &&
                (actionStatus === "pendente" || actionStatus === "autorizado" || actionStatus === "em_andamento") &&
                isOwn;
              return (
                <li key={t.id} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5">
                  <div className="min-w-0 flex-1">
                    {t.priority === "urgente" && (
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${PRIORITY_TONE[t.priority] ?? PRIORITY_TONE.media}`}
                        >
                          <Flame className="mr-1 h-3 w-3" />
                          {t.priority}
                        </span>
                      </div>
                    )}
                    <div className="mt-1 truncate font-semibold">{clientName || t.title}</div>
                    <ClientAddressBlock info={clientAddress} compact />
                    <TaskWorkInfo colleagues={colleaguesByTask[t.id]} docs={docsByTask[t.id]} compact />
                    <ClientInstructionsToggle
                      text={t.client_id ? clientInstructions[t.client_id] : undefined}
                      compact
                    />
                    <div className="mt-0.5 text-xs text-muted-foreground">
                      {t.scheduled_for
                        ? `${formatWallDate(t.scheduled_for)} · ${formatWallTime(t.scheduled_for)}`
                        : t.recurrence_date || t.due_at
                          ? `${formatWallDate(t.recurrence_date ?? t.due_at)} · Sem horario definido`
                          : tr("Sem horário definido")}
                    </div>
                  </div>
                  <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
                    {t.status !== "cancelado" && (
                      <Button
                        size="lg"
                        className="h-12 shrink-0"
                        variant={operationalStatus === "ausente" ? "outline" : "default"}
                        disabled={
                          isStarting ||
                          (operationalStatus !== "ausente" && !canStart) ||
                          (operationalStatus === "ausente" && requestingAuth && requestingAuthId === t.id)
                        }
                        onClick={() => (operationalStatus === "ausente" ? onRequestAuth(t.id) : onStart(t))}
                      >
                        {operationalStatus === "ausente" ? (
                          <>
                            <Send className="mr-2 h-5 w-5" />
                            {tr("Solicitar autorização")}
                          </>
                        ) : tMode === "manual" || t.status === "em_andamento" ? (
                          <>
                            <LogIn className="mr-2 h-5 w-5" />
                            {tr("Bater entrada")}
                          </>
                        ) : (
                          <>
                            <Play className="mr-2 h-5 w-5" />
                            {tr("Iniciar")}
                          </>
                        )}
                      </Button>
                    )}
                    {canMarkAbsent && (isManager || canBecomeAbsent(t)) && (
                      <Button
                        size="lg"
                        variant="outline"
                        className="h-12 shrink-0"
                        disabled={markingAbsent && markingAbsentId === t.id}
                        onClick={() => onMarkAbsent(t.id)}
                      >
                        <UserX className="mr-2 h-5 w-5" /> {tr("Marcar falta")}
                      </Button>
                    )}
                    {currentUserId && canRefuseTask(t, { userId: currentUserId }) && (
                      <Button size="lg" variant="outline" className="h-12 shrink-0" onClick={() => onRefuseTask(t)}>
                        <XCircle className="mr-2 h-5 w-5" /> {tr("Recusar tarefa")}
                      </Button>
                    )}
                    {currentUserId && canCancelTask(t, { userId: currentUserId, isManager }) && (
                      <Button size="lg" variant="outline" className="h-12 shrink-0" onClick={() => onCancelTask(t)}>
                        <Ban className="mr-2 h-5 w-5" /> {tr("Cancelar tarefa")}
                      </Button>
                    )}
                    {((currentUserId && canArchiveBy(t, { userId: currentUserId, isManager })) || lateLabel) && (
                      <div className="flex items-center gap-2">
                        {currentUserId && canArchiveBy(t, { userId: currentUserId, isManager }) && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-8 shrink-0 px-3 text-xs text-muted-foreground"
                            onClick={() => onArchiveTask(t)}
                          >
                            <Archive className="mr-1.5 h-4 w-4" /> {tr("Arquivar")}
                          </Button>
                        )}
                        {lateLabel && <LateBadge label={lateLabel} />}
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

type ClientAddressInfo = { address: string | null; lat: number | null; lng: number | null };

/** Endereço e coordenadas dos clientes (a RLS deixa o funcionário ler os das suas tarefas). */
function useClientAddresses(clientIds: string[]): Record<string, ClientAddressInfo> {
  const { data = {} } = useQuery({
    queryKey: ["punch-client-addresses", clientIds],
    queryFn: async () => {
      const map: Record<string, ClientAddressInfo> = {};
      if (clientIds.length === 0) return map;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase.from("clients" as never) as any)
        .select("id,address,geo_address,geo_lat,geo_lng")
        .in("id", clientIds);
      if (error) throw error;
      for (const r of (data ?? []) as {
        id: string;
        address: string | null;
        geo_address: string | null;
        geo_lat: number | null;
        geo_lng: number | null;
      }[]) {
        map[r.id] = {
          address: (r.address ?? "").trim() || (r.geo_address ?? "").trim() || null,
          lat: typeof r.geo_lat === "number" ? r.geo_lat : null,
          lng: typeof r.geo_lng === "number" ? r.geo_lng : null,
        };
      }
      return map;
    },
    enabled: clientIds.length > 0,
    staleTime: 5 * 60 * 1000,
  });
  return data;
}


/**
 * Endereço do cliente com atalhos de navegação (Google Maps, Waze, Mapas) e cópia.
 * Usa as coordenadas do cadastro quando existem (mais precisas); senão o endereço escrito.
 */
function ClientAddressBlock({ info, compact = false }: { info?: ClientAddressInfo; compact?: boolean }) {
  if (!info) return null;
  const hasCoords = info.lat !== null && info.lng !== null;
  const coords = hasCoords ? `${info.lat},${info.lng}` : null;
  const text = info.address;
  if (!coords && !text) return null;
  const dest = coords ?? encodeURIComponent(text ?? "");
  const links = [
    { label: "Google Maps", href: `https://www.google.com/maps/dir/?api=1&destination=${dest}` },
    {
      label: "Waze",
      href: coords ? `https://waze.com/ul?ll=${coords}&navigate=yes` : `https://waze.com/ul?q=${dest}&navigate=yes`,
    },
    { label: "Mapas", href: `https://maps.apple.com/?daddr=${dest}` },
  ];
  const copy = async () => {
    const value = text ?? coords ?? "";
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
      } else {
        const el = document.createElement("textarea");
        el.value = value;
        el.setAttribute("readonly", "");
        el.style.position = "fixed";
        el.style.opacity = "0";
        document.body.appendChild(el);
        el.select();
        document.execCommand("copy");
        document.body.removeChild(el);
      }
      toast.success(tr("Endereço copiado"));
    } catch {
      toast.error(tr("Não foi possível copiar o endereço"));
    }
  };
  return (
    <div className={compact ? "mt-1.5 space-y-1.5" : "mt-2 space-y-2"}>
      <div className={`flex items-start gap-1.5 text-muted-foreground ${compact ? "text-xs" : "text-sm"}`}>
        <MapPin className={compact ? "mt-0.5 h-3 w-3 shrink-0" : "mt-0.5 h-3.5 w-3.5 shrink-0"} />
        <span className="break-words">{text ?? tr("Localização do cliente no mapa")}</span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
          <Navigation className="h-3 w-3" /> {tr("Ir com:")}
        </span>
        {links.map((l) => (
          <a
            key={l.label}
            href={l.href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 items-center rounded-md border border-border bg-background px-2.5 text-xs font-medium hover:bg-muted"
          >
            {l.label}
          </a>
        ))}
        <button
          type="button"
          onClick={() => void copy()}
          className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-background px-2.5 text-xs font-medium hover:bg-muted"
        >
          <Copy className="h-3.5 w-3.5" /> {tr("Copiar")}
        </button>
      </div>
    </div>
  );
}

function LateBadge({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded bg-destructive/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-destructive">
      <AlertCircle className="h-3 w-3" /> {label}
    </span>
  );
}

/**
 * "Instruções adicionais" do cliente (clients.instructions) na Folha de Ponto.
 * Leitura separada e tolerante a falhas: se der erro devolve {} e a tela continua
 * exatamente igual (endereço, ponto e botões não dependem disto).
 */
function usePunchClientInstructions(clientIds: string[]): Record<string, string> {
  const ids = Array.from(new Set(clientIds.filter((id) => !!id))).sort();
  const { data } = useQuery({
    queryKey: ["punch-client-instructions", ids],
    queryFn: async () => {
      const map: Record<string, string> = {};
      if (ids.length === 0) return map;
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const { data, error } = await (supabase.from("clients" as never) as any)
          .select("id,instructions")
          .in("id", ids);
        if (error) return map;
        for (const r of (data ?? []) as { id: string; instructions: string | null }[]) {
          const text = (r.instructions ?? "").trim();
          if (text) map[r.id] = text;
        }
      } catch {
        // sem instruções: a tela segue igual
      }
      return map;
    },
    enabled: ids.length > 0,
    staleTime: 60 * 1000,
    retry: false,
  });
  return data ?? {};
}

/** Botão "Ver instruções do cliente": só aparece com texto; começa fechado. */
function ClientInstructionsToggle({ text, compact = false }: { text?: string | null; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const value = (text ?? "").trim();
  if (!value) return null;
  return (
    <div className={`${compact ? "mt-1" : "mt-2"} min-w-0`}>
      <button
        type="button"
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((o) => !o);
        }}
        className="inline-flex max-w-full items-center gap-1.5 rounded-md text-xs font-medium text-primary-ink hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <InfoIcon className="h-3.5 w-3.5 shrink-0" aria-hidden />
        <span className="truncate">{open ? tr("Ocultar instruções do cliente") : tr("Ver instruções do cliente")}</span>
        <ChevronDownIcon
          className={`h-3.5 w-3.5 shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>
      {open && (
        <p className="mt-1 whitespace-pre-wrap break-words rounded-md border border-border bg-muted/40 px-2.5 py-2 text-xs text-foreground">
          {value}
        </p>
      )}
    </div>
  );
}
