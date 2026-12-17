import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type RefObject } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  APPROVED_STAGES,
  STAGE_LABEL,
  STAGE_TONE,
  expenseStage,
  stageChange,
  type ExpenseStage,
} from "@/lib/expense-stage";
import { EmployeePicker } from "@/components/common/EmployeePicker";
import { toast } from "sonner";
import { RecordHistoryMenu } from "@/components/history/RecordHistoryMenu";
import { exportToExcel, exportToPdf, type ExportColumn } from "@/lib/exports";
import {
  CreditCard,
  Check,
  X as XIcon,
  Upload,
  Camera,
  Download,
  Plus,
  Trash2,
  Pencil,
  FileSpreadsheet,
  FileText,
  Package,
} from "lucide-react";
import {
  attachmentArchiveName,
  describeExpenseFilters,
  expenseFilterParams,
  filterExpenses,
  monthShortcut,
  summarizeExpenseSelection,
  type ExpenseSelectionFilters,
} from "@/lib/expense-attachments";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { tr } from "@/i18n";

const FOCUS_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Aberto por notificação: ?expense=<despesa>&employee=<funcionário> (só UUIDs válidos). */
interface DespesasSearch {
  expense?: string;
  employee?: string;
}

export const Route = createFileRoute("/app/despesas")({
  validateSearch: (raw: Record<string, unknown>): DespesasSearch => ({
    expense: typeof raw.expense === "string" && FOCUS_UUID.test(raw.expense) ? raw.expense : undefined,
    employee: typeof raw.employee === "string" && FOCUS_UUID.test(raw.employee) ? raw.employee : undefined,
  }),
  component: DespesasPage,
});

type ExpenseStatus = "pendente" | "aprovada" | "rejeitada";
type PaymentStatus = "aguardando_pagamento" | "paga";
type ExpenseDraft = {
  expenseDate: string;
  amount: string;
  reason: string;
  notes: string;
};
type ExpenseRow = {
  id: string;
  company_id: string;
  user_id: string;
  expense_date: string;
  amount: number;
  reason: string;
  notes: string | null;
  attachment_path: string | null;
  attachment_mime: string | null;
  status: ExpenseStatus;
  payment_status: PaymentStatus | null;
  paid_by: string | null;
  paid_at: string | null;
  decided_by: string | null;
  decided_at: string | null;
  decision_reason: string | null;
  created_at: string;
  /** SUP-301: mês do Resumo para pagamento em que a despesa foi incluída. */
  payroll_year?: number | null;
  payroll_month?: number | null;
};

const STATUS_TONE: Record<ExpenseStatus, string> = {
  pendente: "bg-warning/15 text-warning-foreground",
  aprovada: "bg-success/15 text-success",
  rejeitada: "bg-destructive/15 text-destructive",
};
const STATUS_LABEL: Record<ExpenseStatus, string> = {
  pendente: "pendente",
  aprovada: "aprovada",
  rejeitada: "rejeitada",
};
const PAYMENT_LABEL: Record<PaymentStatus, string> = {
  aguardando_pagamento: "aguarda pagamento",
  paga: "paga",
};
const EXPENSE_FILE_MIME_BY_EXTENSION: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  jpe: "image/jpeg",
  png: "image/png",
  heic: "image/heic",
  heif: "image/heif",
  webp: "image/webp",
  avif: "image/avif",
  gif: "image/gif",
  pdf: "application/pdf",
};
const expenseFileMime = (file: File) =>
  file.type || EXPENSE_FILE_MIME_BY_EXTENSION[file.name.split(".").pop()?.toLowerCase() ?? ""] || "";
const isExpenseFileSupported = (file: File) => {
  const mime = expenseFileMime(file);
  return mime === "application/pdf" || mime.startsWith("image/");
};

const EXPENSE_DRAFT_DB = "omnibiz-expense-drafts-v1";
const EXPENSE_DRAFT_STORE = "attachments";

type StoredExpenseAttachment = {
  blob: Blob;
  name: string;
  type: string;
  lastModified: number;
};

const openExpenseDraftDb = () => {
  if (typeof indexedDB === "undefined") return Promise.resolve<IDBDatabase | null>(null);
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(EXPENSE_DRAFT_DB, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(EXPENSE_DRAFT_STORE)) {
        request.result.createObjectStore(EXPENSE_DRAFT_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
};

const saveExpenseDraftAttachment = async (key: string | null, file: File) => {
  if (!key) return;
  const db = await openExpenseDraftDb();
  if (!db) return;
  await new Promise<void>((resolve, reject) => {
    const request = db
      .transaction(EXPENSE_DRAFT_STORE, "readwrite")
      .objectStore(EXPENSE_DRAFT_STORE)
      .put({ blob: file, name: file.name, type: expenseFileMime(file), lastModified: file.lastModified }, key);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
  db.close();
};

const loadExpenseDraftAttachment = async (key: string | null) => {
  if (!key) return null;
  const db = await openExpenseDraftDb();
  if (!db) return null;
  const stored = await new Promise<StoredExpenseAttachment | undefined>((resolve, reject) => {
    const request = db.transaction(EXPENSE_DRAFT_STORE, "readonly").objectStore(EXPENSE_DRAFT_STORE).get(key);
    request.onsuccess = () => resolve(request.result as StoredExpenseAttachment | undefined);
    request.onerror = () => reject(request.error);
  });
  db.close();
  return stored ? new File([stored.blob], stored.name, { type: stored.type, lastModified: stored.lastModified }) : null;
};

const clearExpenseDraftAttachment = async (key: string | null) => {
  if (!key) return;
  const db = await openExpenseDraftDb();
  if (!db) return;
  await new Promise<void>((resolve, reject) => {
    const request = db.transaction(EXPENSE_DRAFT_STORE, "readwrite").objectStore(EXPENSE_DRAFT_STORE).delete(key);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
  db.close();
};

const saveExpenseDraft = (key: string | null, draft: ExpenseDraft) => {
  if (!key) return;
  try {
    sessionStorage.setItem(key, JSON.stringify(draft));
  } catch {
    // O rascunho é apenas um apoio e não pode bloquear o formulário.
  }
};

// OmniBiz sync marker 2026-08-27: mobile camera/gallery attachments accept image/* and PDF.

const fmtDate = (d: string) => new Date(d + "T00:00:00").toLocaleDateString("pt-PT");
const fmtDateTime = (d: string | null | undefined) =>
  d ? new Date(d).toLocaleString("pt-PT", { dateStyle: "short", timeStyle: "short" }) : "-";
const fmtEur = (n: number) => n.toLocaleString("pt-PT", { style: "currency", currency: "EUR" });

function DespesasPage() {
  const { user, currentCompanyId, isManager } = useAuth();
  const qc = useQueryClient();

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ["expenses", currentCompanyId, user?.id],
    enabled: !!user?.id && !!currentCompanyId,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("employee_expenses")
        .select("*")
        .eq("company_id", currentCompanyId!)
        .order("expense_date", { ascending: false });
      if (error) throw error;
      return (data ?? []) as ExpenseRow[];
    },
  });

  const userIds = useMemo(() => Array.from(new Set(rows.map((r) => r.user_id))), [rows]);
  const { data: userProfiles = {} } = useQuery({
    queryKey: ["exp-profiles", userIds.join(",")],
    enabled: userIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("id, full_name, job_title").in("id", userIds);
      return Object.fromEntries(
        (data ?? []).map((p: any) => [
          p.id,
          {
            name: p.full_name ?? "Colaborador",
            jobTitle: p.job_title?.trim() || "—",
          },
        ]),
      ) as Record<string, { name: string; jobTitle: string }>;
    },
  });

  // Mantém retrocompatibilidade de nomes simples
  const names = useMemo(
    () => Object.fromEntries(Object.entries(userProfiles).map(([id, p]) => [id, p.name])) as Record<string, string>,
    [userProfiles],
  );

  const { data: companyMeta } = useQuery({
    queryKey: ["company-meta-expenses", currentCompanyId],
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

  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().slice(0, 10));
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const pickerDraftRef = useRef<ExpenseDraft | null>(null);
  const [draftReady, setDraftReady] = useState(false);
  const draftStorageKey = user?.id && currentCompanyId ? `omnibiz:expense-draft:${currentCompanyId}:${user.id}` : null;
  const attachmentDraftKey = draftStorageKey ? `${draftStorageKey}:attachment` : null;

  // A câmera do Android pode suspender ou recriar a página por pressão de
  // memória. O rascunho textual é restaurado quando a aplicação regressa.
  useEffect(() => {
    if (!draftStorageKey) return;
    try {
      const saved = sessionStorage.getItem(draftStorageKey);
      if (saved) {
        const draft = JSON.parse(saved) as Partial<ExpenseDraft>;
        if (typeof draft.expenseDate === "string") setExpenseDate(draft.expenseDate);
        if (typeof draft.amount === "string") setAmount(draft.amount);
        if (typeof draft.reason === "string") setReason(draft.reason);
        if (typeof draft.notes === "string") setNotes(draft.notes);
      }
    } catch {
      // Um rascunho inválido não deve bloquear o formulário.
    }
    setDraftReady(true);
  }, [draftStorageKey]);

  useEffect(() => {
    if (!draftStorageKey || !draftReady) return;
    const draft: ExpenseDraft = { expenseDate, amount, reason, notes };
    saveExpenseDraft(draftStorageKey, draft);
  }, [amount, draftReady, draftStorageKey, expenseDate, notes, reason]);

  useEffect(() => {
    if (!attachmentDraftKey) return;
    let cancelled = false;
    void loadExpenseDraftAttachment(attachmentDraftKey)
      .then((saved) => {
        if (!cancelled && saved) setFile(saved);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [attachmentDraftKey]);

  // Pré-visualização só para imagens; PDF cai no ícone.
  useEffect(() => {
    if (!file || !expenseFileMime(file).startsWith("image/")) {
      setFilePreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setFilePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  /**
   * Chrome Android aborta o seletor quando o value é limpo dentro do próprio
   * onClick do input. Limpar antes do click() programático resolve e mantém a
   * possibilidade de escolher o mesmo arquivo novamente.
   */
  const openPicker = (ref: RefObject<HTMLInputElement | null>) => {
    const input = ref.current;
    if (!input) return;
    const draft = { expenseDate, amount, reason, notes };
    pickerDraftRef.current = draft;
    saveExpenseDraft(draftStorageKey, draft);
    input.value = "";
    try {
      const picker = input as HTMLInputElement & { showPicker?: () => void };
      if (typeof picker.showPicker === "function") picker.showPicker();
      else input.click();
    } catch {
      input.click();
    }
  };

  const onPicked = (e: ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const input = e.currentTarget;
    const selected = input.files?.[0] ?? null;
    if (!selected) return; // usuário cancelou: mantém o anexo anterior
    if (selected.size > 20 * 1024 * 1024) {
      toast.error(tr("O comprovante deve ter no máximo 20 MB."));
      input.value = "";
      return;
    }
    if (!isExpenseFileSupported(selected)) {
      toast.error(tr("Formato não suportado. Use uma imagem (JPG, PNG, WEBP, HEIC) ou PDF."));
      input.value = "";
      return;
    }
    const preserved = pickerDraftRef.current;
    if (preserved) {
      setExpenseDate(preserved.expenseDate);
      setAmount(preserved.amount);
      setReason(preserved.reason);
      setNotes(preserved.notes);
    }
    setFile(selected);
    void saveExpenseDraftAttachment(attachmentDraftKey, selected).catch(() => undefined);
    toast.success(tr("Comprovante anexado. Envie a despesa para guardar."));
  };

  const create = useMutation({
    mutationFn: async () => {
      if (!currentCompanyId || !user?.id) throw new Error(tr("Empresa não selecionada"));
      const value = Number(amount.replace(",", "."));
      if (!Number.isFinite(value) || value < 0) throw new Error(tr("Valor inválido"));
      if (!reason.trim()) throw new Error(tr("Indique o motivo"));
      const { data: expense, error } = await (supabase as any)
        .from("employee_expenses")
        .insert({
          company_id: currentCompanyId,
          user_id: user.id,
          expense_date: expenseDate,
          amount: value,
          reason: reason.trim(),
          notes: notes.trim() || null,
        })
        .select("id")
        .single();
      if (error) throw error;
      if (!file) return;

      const safe = file.name.replace(/[^a-zA-Z0-9._-]+/g, "_");
      const path = `${currentCompanyId}/${user.id}/${expense.id}/${Date.now()}-${safe}`;
      const up = await supabase.storage.from("employee-expenses").upload(path, file, {
        contentType: expenseFileMime(file),
        upsert: false,
      });
      if (up.error) {
        await (supabase as any).from("employee_expenses").delete().eq("id", expense.id);
        throw new Error(`Não foi possível anexar o comprovante: ${up.error.message}`);
      }

      const { error: attachError } = await (supabase as any)
        .from("employee_expenses")
        .update({
          attachment_path: path,
          attachment_mime: expenseFileMime(file) || null,
          attachment_size: file.size,
        })
        .eq("id", expense.id);
      if (attachError) {
        await supabase.storage.from("employee-expenses").remove([path]);
        await (supabase as any).from("employee_expenses").delete().eq("id", expense.id);
        throw new Error(`Não foi possível associar o comprovante: ${attachError.message}`);
      }
    },
    onSuccess: () => {
      toast.success(tr("Despesa enviada para aprovação"));
      if (draftStorageKey) sessionStorage.removeItem(draftStorageKey);
      void clearExpenseDraftAttachment(attachmentDraftKey).catch(() => undefined);
      setExpenseDate(new Date().toISOString().slice(0, 10));
      setAmount("");
      setReason("");
      setNotes("");
      setFile(null);
      pickerDraftRef.current = null;
      if (galleryInputRef.current) galleryInputRef.current.value = "";
      if (cameraInputRef.current) cameraInputRef.current.value = "";
      qc.invalidateQueries({ queryKey: ["expenses"] });
    },
    onError: (e: any) => toast.error(e.message ?? "Falha ao enviar"),
  });

  const decide = useMutation({
    mutationFn: async (vars: { id: string; action: "aprovar" | "rejeitar"; reason?: string }) => {
      const { error } = await (supabase as any).rpc("expense_decide", {
        _id: vars.id,
        _action: vars.action,
        _reason: vars.reason ?? null,
      });
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      toast.success(v.action === "aprovar" ? "Despesa aprovada" : "Despesa rejeitada");
      qc.invalidateQueries({ queryKey: ["expenses"] });
    },
    onError: (e: any) => toast.error(e.message ?? "Falha"),
  });

  const remove = useMutation({
    mutationFn: async (row: ExpenseRow) => {
      // Apaga primeiro a despesa (RLS valida no servidor) e só depois o comprovante,
      // para nunca perder o ficheiro de uma despesa que não pôde ser apagada.
      const { data, error } = await (supabase as any).from("employee_expenses").delete().eq("id", row.id).select("id");
      if (error) throw error;
      if (!data || data.length === 0) throw new Error(tr("Sem permissão para excluir esta despesa"));
      if (row.attachment_path) {
        const { error: fileError } = await supabase.storage.from("employee-expenses").remove([row.attachment_path]);
        if (fileError) console.warn("[despesas] comprovante não removido", fileError);
      }
    },
    onSuccess: () => {
      setDeleteTarget(null);
      toast.success(tr("Despesa excluída"));
      qc.invalidateQueries({ queryKey: ["expenses"] });
    },
    onError: (e: any) => toast.error(e.message ?? "Falha"),
  });

  /** Despesa a excluir (confirmação antes de apagar). */
  const [deleteTarget, setDeleteTarget] = useState<ExpenseRow | null>(null);
  // SUP-280: o gestor pode reverter a aprovação de uma despesa ainda não paga (volta a pendente).
  // Só muda o estado e os campos da decisão/pagamento; data, valor, motivo e comprovante ficam iguais.
  const revertApprovalRow = async (row: ExpenseRow) => {
      const { data, error } = await (supabase as any)
        .from("employee_expenses")
        .update({
          status: "pendente",
          decided_by: null,
          decided_at: null,
          decision_reason: null,
          payment_status: null,
          paid_by: null,
          paid_at: null,
        })
        .eq("id", row.id)
        .eq("status", "aprovada")
        .or("payment_status.is.null,payment_status.neq.paga")
        .select("id");
      if (error) throw error;
      if (!data || data.length === 0) {
        throw new Error(tr("Não foi possível reverter: a despesa pode já estar paga ou ter mudado."));
      }
  };
  /** Gestor ou owner edita qualquer despesa (pendente, aprovada ou rejeitada). Status, aprovador e pagamento mantêm-se; o RLS valida no servidor. */
  const [editingExpense, setEditingExpense] = useState<ExpenseRow | null>(null);
  const [editDate, setEditDate] = useState("");
  const [editAmount, setEditAmount] = useState("");
  const [editReason, setEditReason] = useState("");
  const [editNotes, setEditNotes] = useState("");
  /** SUP-331: estado escolhido no lápis (Aprovada / Aguarda pagamento / Paga / voltar a Pendente). */
  const [editStage, setEditStage] = useState<ExpenseStage>("pendente");
  const openEditExpense = (row: ExpenseRow) => {
    setEditingExpense(row);
    setEditStage(expenseStage(row));
    setEditDate(row.expense_date);
    setEditAmount(String(row.amount).replace(".", ","));
    setEditReason(row.reason ?? "");
    setEditNotes(row.notes ?? "");
  };
  const updateExpense = useMutation({
    mutationFn: async () => {
      if (!editingExpense) return;
      const value = Number(editAmount.trim().replace(",", "."));
      if (!editAmount.trim() || !Number.isFinite(value) || value < 0) throw new Error(tr("Valor inválido"));
      if (!/^\d{4}-\d{2}-\d{2}$/.test(editDate)) throw new Error(tr("Indique a data da despesa"));
      if (!editReason.trim()) throw new Error(tr("Indique o motivo"));
      const { data, error } = await (supabase as any)
        .from("employee_expenses")
        .update({
          expense_date: editDate,
          amount: value,
          reason: editReason.trim(),
          notes: editNotes.trim() || null,
        })
        .eq("id", editingExpense.id)
        .select("id");
      if (error) throw error;
      if (!data || data.length === 0) throw new Error(tr("Sem permissão para editar esta despesa"));
      // SUP-331: mudança de estado (validada no banco pelas RPCs/RLS).
      const change = stageChange(expenseStage(editingExpense), editStage);
      if (change.kind === "revert") await revertApprovalRow(editingExpense);
      if (change.kind === "payment") {
        const { error: payError } = await (supabase as any).rpc("expense_mark_payment", {
          _id: editingExpense.id,
          _payment_status: change.value,
        });
        if (payError) throw payError;
      }
    },
    onSuccess: () => {
      toast.success(tr("Despesa atualizada"));
      setEditingExpense(null);
      qc.invalidateQueries({ queryKey: ["expenses"] });
    },
    onError: (e: any) => toast.error(e?.message ?? "Falha ao atualizar a despesa"),
  });

  const [filterStatus, setFilterStatus] = useState<"all" | ExpenseStatus>("all");
  const [filterPayment, setFilterPayment] = useState<"all" | PaymentStatus>("all");
  const [filterUser, setFilterUser] = useState<string>("all");

  // Notificação: abre já no funcionário em questão e destaca a despesa.
  const focusSearch = Route.useSearch();
  const focusExpenseId = focusSearch.expense ?? null;
  const focusEmployeeId =
    focusSearch.employee ?? (focusExpenseId ? (rows.find((r) => r.id === focusExpenseId)?.user_id ?? null) : null);
  useEffect(() => {
    if (focusEmployeeId && isManager) setFilterUser(focusEmployeeId);
  }, [focusEmployeeId, isManager]);
  useEffect(() => {
    if (!focusExpenseId) return;
    let tries = 0;
    const timer = window.setInterval(() => {
      tries += 1;
      const el = document.querySelector<HTMLElement>(`[data-expense-id="${focusExpenseId}"]`);
      if (el) {
        window.clearInterval(timer);
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        // Foco exato: pisca alguns segundos e fica marcada (contorno + fundo) até sair da tela.
        el.setAttribute("tabindex", "-1");
        el.focus({ preventScroll: true });
        el.classList.add("ring-4", "ring-primary", "ring-offset-2", "rounded-lg", "bg-primary/10", "animate-pulse");
        window.setTimeout(() => el.classList.remove("animate-pulse"), 4500);
      } else if (tries > 25) {
        window.clearInterval(timer);
      }
    }, 300);
    return () => window.clearInterval(timer);
  }, [focusExpenseId, rows.length]);
  const [filterDateBy, setFilterDateBy] = useState<"expense_date" | "created_at">("expense_date");
  const [filterStartDate, setFilterStartDate] = useState("");
  const [filterEndDate, setFilterEndDate] = useState("");
  // SUP-359 (15/12/2026): por defeito, colaboradores por ordem alfabética
  // (lista, Excel e PDF seguem esta ordem). "Mais recentes" continua disponível.
  const [sortBy, setSortBy] = useState<"date_desc" | "name_asc">("name_asc");
  /** Filtro por Cargo / Função (profiles.job_title, o mesmo da tela Usuários). "all" = todos. */
  const [filterJob, setFilterJob] = useState<string>("all");
  const [attachmentAction, setAttachmentAction] = useState<"zip" | null>(null);
  const [attachmentResult, setAttachmentResult] = useState<string | null>(null);
  const [confirmDownload, setConfirmDownload] = useState(false);
  // Seleção única: lista, Excel, PDF e comprovantes usam exatamente estes filtros.
  const selection: ExpenseSelectionFilters = {
    status: filterStatus,
    payment: filterPayment,
    userId: filterUser,
    dateBy: filterDateBy,
    start: filterStartDate,
    end: filterEndDate,
  };
  /** Normaliza o Cargo / Função para agrupar grafias iguais ("Life Tidy" e " life tidy"). */
  const expenseJobKey = (value: string | null | undefined) => {
    const v = (value ?? "").trim().replace(/\s+/g, " ");
    return v === "—" ? "" : v.toLocaleLowerCase("pt-BR");
  };
  const jobOptions = useMemo(() => {
    const byKey = new Map<string, string>();
    let hasEmpty = false;
    for (const p of Object.values(userProfiles)) {
      const key = expenseJobKey(p.jobTitle);
      if (!key) hasEmpty = true;
      else if (!byKey.has(key)) byKey.set(key, p.jobTitle.trim().replace(/\s+/g, " "));
    }
    const options = Array.from(byKey, ([key, label]) => ({ key, label })).sort((a, b) =>
      a.label.localeCompare(b.label, "pt-BR"),
    );
    return { options, hasEmpty };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userProfiles]);
  const jobFilterLabel =
    filterJob === "all"
      ? null
      : filterJob === "__sem_cargo__"
        ? "Sem cargo / função"
        : (jobOptions.options.find((o) => o.key === filterJob)?.label ?? filterJob);
  const filteredBase = filterExpenses(rows, selection).filter((r) => {
    if (filterJob === "all") return true;
    const key = expenseJobKey(userProfiles[r.user_id]?.jobTitle);
    return filterJob === "__sem_cargo__" ? !key : key === filterJob;
  });

  // Ordenação selecionada: "Mais recentes" mantém a ordem atual; "Nome (A-Z)" ordena por colaborador.
  const filtered = useMemo(() => {
    if (sortBy !== "name_asc") return filteredBase;
    return [...filteredBase].sort((a, b) => {
      const nameA = (userProfiles[a.user_id]?.name ?? "").toLowerCase();
      const nameB = (userProfiles[b.user_id]?.name ?? "").toLowerCase();
      const comp = nameA.localeCompare(nameB, "pt", { sensitivity: "base" });
      if (comp !== 0) return comp;
      return b.expense_date.localeCompare(a.expense_date);
    });
  }, [filteredBase, sortBy, userProfiles]);
  const selectionSummary = summarizeExpenseSelection(filtered);
  const activeFiltersText = describeExpenseFilters({
    statusLabel: filterStatus !== "all" ? STATUS_LABEL[filterStatus] : null,
    paymentLabel: filterPayment !== "all" ? PAYMENT_LABEL[filterPayment] : null,
    employeeName: filterUser !== "all" ? (names[filterUser] ?? "Colaborador") : null,
    dateBy: filterDateBy,
    start: filterStartDate,
    end: filterEndDate,
  });
  // Redefine todos os filtros e a ordenação ao estado inicial.
  const handleClearAllFilters = () => {
    setFilterStatus("all");
    setFilterPayment("all");
    setFilterUser("all");
    setFilterDateBy("expense_date");
    setFilterStartDate("");
    setFilterEndDate("");
    setSortBy("name_asc");
    setFilterJob("all");
  };

  useEffect(
    () => setAttachmentResult(null),
    [filterStatus, filterPayment, filterUser, filterDateBy, filterStartDate, filterEndDate, sortBy, filterJob],
  );
  const pending = filtered.filter((r) => r.status === "pendente");
  const decided = filtered.filter((r) => r.status !== "pendente");

  const exportExpenses = (kind: "xlsx" | "pdf") => {
    if (filtered.length === 0) {
      toast.info(tr("Não há despesas para exportar com os filtros atuais."));
      return;
    }
    const columns: ExportColumn<ExpenseRow>[] = [
      { header: "Colaborador", accessor: (r) => userProfiles[r.user_id]?.name ?? "Colaborador", width: 120 },
      { header: "Função / Cargo", accessor: (r) => userProfiles[r.user_id]?.jobTitle ?? "—", width: 110 },
      { header: "Data despesa", accessor: (r) => fmtDate(r.expense_date), width: 72 },
      { header: "Data envio", accessor: (r) => fmtDateTime(r.created_at), width: 92 },
      { header: "Valor", accessor: (r) => fmtEur(r.amount), width: 64 },
      { header: "Motivo", accessor: (r) => r.reason, width: 140 },
      { header: "Estado", accessor: (r) => STATUS_LABEL[r.status], width: 72 },
      {
        header: "Pagamento",
        accessor: (r) => (r.status === "aprovada" ? STAGE_LABEL[expenseStage(r)] : "-"),
        width: 88,
      },
      { header: "Pago em", accessor: (r) => fmtDateTime(r.paid_at), width: 92 },
      {
        header: "Mês de pagamento",
        accessor: (r) =>
          r.payroll_year && r.payroll_month
            ? `${String(r.payroll_month).padStart(2, "0")}/${r.payroll_year}`
            : "",
        width: 70,
      },
      { header: "Observações", accessor: (r) => r.notes ?? "", width: 170 },
    ];
    // O arquivo sai com exatamente as linhas e os filtros da tela.
    const subtitle = jobFilterLabel ? `${activeFiltersText} · Cargo / Função: ${jobFilterLabel}` : activeFiltersText;
    const meta = {
      fileName: `despesas-${new Date().toISOString().slice(0, 10)}`,
      title: "Despesas",
      companyName: companyMeta?.name ?? null,
      primaryColor: companyMeta?.primary_color ?? null,
      subtitle,
    };
    if (kind === "xlsx") exportToExcel(filtered, columns, meta);
    else exportToPdf(filtered, columns, meta);
  };

  const openAttachment = async (path: string) => {
    const { data } = await supabase.storage.from("employee-expenses").createSignedUrl(path, 60);
    if (data?.signedUrl) window.open(data.signedUrl, "_blank");
  };

  const fetchAttachmentReport = async (format: "manifest" | "zip") => {
    if (!currentCompanyId) throw new Error(tr("Empresa não selecionada."));
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData.session?.access_token;
    if (!token) throw new Error(tr("Sessão expirada. Entre novamente."));
    const params = expenseFilterParams(selection);
    params.set("companyId", currentCompanyId);
    params.set("format", format);
    const response = await fetch(`/api/expenses/attachments?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) {
      const payload = (await response.json().catch(() => null)) as { error?: string } | null;
      throw new Error(payload?.error ?? "Não foi possível preparar os comprovantes.");
    }
    return response;
  };

  const requestDownload = () => {
    if (selectionSummary.nonApprovedWithFile > 0) setConfirmDownload(true);
    else void downloadAttachments();
  };

  const downloadAttachments = async () => {
    setAttachmentAction("zip");
    setAttachmentResult(null);
    try {
      const response = await fetchAttachmentReport("zip");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      const fileName = attachmentArchiveName(selection, filterUser !== "all" ? names[filterUser] : null);
      link.download = fileName;
      link.click();
      setAttachmentResult(`Arquivo ${fileName} baixado.`);
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Falha ao baixar comprovantes.");
    } finally {
      setAttachmentAction(null);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex items-center gap-3">
        <div className="grid h-10 w-10 place-items-center rounded-lg bg-primary/15 text-primary-ink">
          <CreditCard className="h-5 w-5" />
        </div>
        <div>
          <h1 className="font-display text-2xl font-semibold">{tr("Despesas")}</h1>
          <p className="text-sm text-muted-foreground">
            {isManager
              ? tr("Aprove ou rejeite as despesas dos colaboradores.")
              : tr("Registe despesas para serem aprovadas pelo gestor.")}
          </p>
        </div>
      </header>

      <section className="rounded-2xl border border-border bg-card p-5">
        <h2 className="mb-3 flex items-center gap-2 font-semibold">
          <Plus className="h-4 w-4" /> {tr("Nova despesa")}
        </h2>
        <div className="grid gap-3 md:grid-cols-3">
          <div>
            <Label htmlFor="exp-date">{tr("Data")}</Label>
            <Input id="exp-date" type="date" value={expenseDate} onChange={(e) => setExpenseDate(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="exp-amount">{tr("Valor (€)")}</Label>
            <Input
              id="exp-amount"
              type="number"
              step="0.01"
              min="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0,00"
            />
          </div>
          <div>
            <Label htmlFor="exp-reason">{tr("Motivo")}</Label>
            <Input
              id="exp-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={tr("Ex.: combustível obra X")}
              maxLength={200}
            />
          </div>
          <div className="md:col-span-3">
            <Label htmlFor="exp-notes">{tr("Observações")}</Label>
            <Textarea id="exp-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
          </div>
          <div className="md:col-span-3 space-y-2">
            {/*
              Chrome Android: um único input com accept combinado + reset de value
              dentro do onClick fazia o seletor abortar silenciosamente. Agora há
              dois inputs explícitos (galeria/arquivos e câmera), acionados por
              botões reais, com o value limpo ANTES do click() programático.
            */}
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="outline" onClick={() => openPicker(galleryInputRef)}>
                <Upload className="h-4 w-4" /> {tr("Escolher da galeria/arquivos")}
              </Button>
              <Button type="button" variant="outline" onClick={() => openPicker(cameraInputRef)}>
                <Camera className="h-4 w-4" /> {tr("Tirar foto")}
              </Button>
              {file && (
                <Button
                  size="sm"
                  variant="ghost"
                  type="button"
                  onClick={() => {
                    setFile(null);
                    void clearExpenseDraftAttachment(attachmentDraftKey).catch(() => undefined);
                    if (galleryInputRef.current) galleryInputRef.current.value = "";
                    if (cameraInputRef.current) cameraInputRef.current.value = "";
                  }}
                >
                  <XIcon className="h-4 w-4" /> {tr("Remover anexo")}
                </Button>
              )}
            </div>
            <input
              ref={galleryInputRef}
              id="exp-file-gallery"
              type="file"
              className="sr-only"
              accept="image/*,application/pdf"
              onChange={onPicked}
            />
            <input
              ref={cameraInputRef}
              id="exp-file-camera"
              type="file"
              className="sr-only"
              accept="image/*"
              capture="environment"
              onChange={onPicked}
            />
            {file ? (
              <div className="flex items-center gap-3 rounded-lg border border-border bg-muted/40 p-2">
                {filePreview ? (
                  <img
                    src={filePreview}
                    alt={tr("Pré-visualização do comprovante")}
                    className="h-16 w-16 rounded-md border border-border object-cover"
                  />
                ) : (
                  <FileText className="h-8 w-8 shrink-0 text-muted-foreground" />
                )}
                <div className="min-w-0 text-xs">
                  <p className="truncate font-medium">{file.name}</p>
                  <p className="text-muted-foreground">
                    {(file.size / 1024 / 1024).toFixed(2)} {tr("MB ·")} {expenseFileMime(file) || tr("tipo desconhecido")}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">{tr("Imagem ou PDF até 20 MB (opcional).")}</p>
            )}
            <span aria-live="polite" className="text-xs text-muted-foreground">
              {file ? tr("Comprovante pronto. Clique em Enviar despesa para guardar.") : ""}
            </span>
          </div>
        </div>
        <div className="mt-3 flex justify-end">
          <Button type="button" onClick={() => create.mutate()} disabled={create.isPending}>
            {tr("Enviar despesa")}
          </Button>
        </div>
      </section>

      {isManager && pending.length > 0 && (
        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="mb-3 font-semibold">{tr("Aguardando aprovação (")}{pending.length})</h2>
          <ul className="space-y-2">
            {pending.map((r) => (
              <PendingRow
                key={r.id}
                row={r}
                name={names[r.user_id] ?? "Colaborador"}
                onOpen={openAttachment}
                onApprove={() => decide.mutate({ id: r.id, action: "aprovar" })}
                onReject={(reason) => decide.mutate({ id: r.id, action: "rejeitar", reason })}
              />
            ))}
          </ul>
        </section>
      )}

      <section className="rounded-2xl border border-border bg-card p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">{tr("Histórico")}</h2>
          <div className="flex flex-wrap gap-2">
            {isManager && (
              <>
                <Button size="sm" variant="outline" onClick={() => exportExpenses("xlsx")}>
                  <FileSpreadsheet className="h-4 w-4" /> {tr("Excel")}
                </Button>
                <Button size="sm" variant="outline" onClick={() => exportExpenses("pdf")}>
                  <FileText className="h-4 w-4" /> PDF
                </Button>
              </>
            )}
            <Select value={filterStatus} onValueChange={(v) => setFilterStatus(v as any)}>
              <SelectTrigger className="w-[160px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{tr("Todos os estados")}</SelectItem>
                <SelectItem value="pendente">{tr("Pendente")}</SelectItem>
                <SelectItem value="aprovada">{tr("Aprovada")}</SelectItem>
                <SelectItem value="rejeitada">{tr("Rejeitada")}</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filterPayment} onValueChange={(v) => setFilterPayment(v as any)}>
              <SelectTrigger className="w-[210px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{tr("Todos os pagamentos")}</SelectItem>
                <SelectItem value="aguardando_pagamento">{tr("Aguarda pagamento")}</SelectItem>
                <SelectItem value="paga">{tr("Paga")}</SelectItem>
              </SelectContent>
            </Select>
            {isManager && (
              <div className="w-[240px]">
                <EmployeePicker
                  employees={Object.entries(names)
                    .map(([id, name]) => ({ id, full_name: name }))
                    .sort((a, b) =>
                      (a.full_name ?? "").localeCompare(b.full_name ?? "", "pt", { sensitivity: "base" }),
                    )}
                  value={filterUser === "all" ? null : filterUser}
                  onChange={(id: string) => setFilterUser(id || "all")}
                clearable
                  placeholder={tr("Todos os colaboradores")}
                  ariaLabel="Filtrar por colaborador"
                />
              </div>
            )}
            {isManager && (
              <Select value={filterJob} onValueChange={setFilterJob}>
                <SelectTrigger className="w-[220px]" aria-label={tr("Filtrar por cargo ou função")}>
                  <SelectValue placeholder={tr("Cargo / função")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{tr("Todos os cargos / funções")}</SelectItem>
                  {jobOptions.options.map((job) => (
                    <SelectItem key={job.key} value={job.key}>
                      {job.label}
                    </SelectItem>
                  ))}
                  {jobOptions.hasEmpty && <SelectItem value="__sem_cargo__">{tr("Sem cargo / função")}</SelectItem>}
                </SelectContent>
              </Select>
            )}
            <Select value={sortBy} onValueChange={(v) => setSortBy(v as typeof sortBy)}>
              <SelectTrigger className="w-[180px]" aria-label={tr("Ordenar relatório")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="date_desc">{tr("Ordenar: Mais recentes")}</SelectItem>
                <SelectItem value="name_asc">{tr("Ordenar: Nome (A-Z)")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        {isManager && (
          <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <Label className="text-xs">{tr("Extrair por")}</Label>
              <Select value={filterDateBy} onValueChange={(v) => setFilterDateBy(v as typeof filterDateBy)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="expense_date">{tr("Data da despesa")}</SelectItem>
                  <SelectItem value="created_at">{tr("Data de envio")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="expense-export-start" className="text-xs">
                {tr("Data inicial")}
              </Label>
              <Input
                id="expense-export-start"
                type="date"
                value={filterStartDate}
                onChange={(e) => setFilterStartDate(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="expense-export-end" className="text-xs">
                {tr("Data final")}
              </Label>
              <Input
                id="expense-export-end"
                type="date"
                value={filterEndDate}
                onChange={(e) => setFilterEndDate(e.target.value)}
              />
            </div>
            <div className="flex flex-wrap items-end gap-1">
              {(["current", "previous"] as const).map((k) => (
                <Button
                  key={k}
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const r = monthShortcut(k);
                    setFilterStartDate(r.start);
                    setFilterEndDate(r.end);
                  }}
                >
                  {k === "current" ? tr("Este mês") : tr("Mês anterior")}
                </Button>
              ))}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleClearAllFilters}
                title={tr("Limpa colaborador, estado, pagamento, datas e ordenação")}
              >
                {tr("Limpar filtros")}
              </Button>
            </div>
          </div>
        )}
        {isManager && (
          <div className="mb-4 space-y-2 border-t border-border pt-4" data-testid="expense-attachments-block">
            <div className="text-xs" data-testid="expense-selection-summary" aria-live="polite">
              {isLoading ? (
                <span className="text-muted-foreground">{tr("Carregando…")}</span>
              ) : (
                <>
                  <div className="font-medium">
                    {selectionSummary.count} {selectionSummary.count === 1 ? "despesa" : "despesas"} ·{" "}
                    {selectionSummary.totalText}
                    {selectionSummary.statusText ? ` · ${selectionSummary.statusText}` : ""}
                  </div>
                  <div className="text-muted-foreground">
                    {selectionSummary.withFile} {tr("com comprovante anexado")}
                    {selectionSummary.missing > 0 && (
                      <span className="text-warning">
                        {" "}
                        · {selectionSummary.missing} {tr("sem comprovante (fora do pacote)")}
                      </span>
                    )}
                  </div>
                  <div className="text-muted-foreground">
                    {activeFiltersText}
                    {jobFilterLabel ? ` · Cargo / Função: ${jobFilterLabel}` : ""}
                  </div>
                </>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                className="w-full sm:w-auto"
                disabled={
                  attachmentAction !== null || isLoading || selectionSummary.withFile === 0 || filterJob !== "all"
                }
                title={
                  filterJob !== "all"
                    ? tr("Para baixar comprovantes, volte o Cargo / Função para Todos (pode filtrar por colaborador).")
                    : undefined
                }
                onClick={requestDownload}
              >
                <Package className="h-4 w-4" /> {attachmentAction === "zip" ? tr("A preparar…") : tr("Baixar comprovantes")}
              </Button>
              {!isLoading && selectionSummary.withFile === 0 && (
                <span className="text-xs text-muted-foreground">{tr("Nenhum comprovante para estes filtros")}</span>
              )}
              {!isLoading && selectionSummary.nonApproved > 0 && selectionSummary.withFile > 0 && (
                <span className="text-xs text-warning">{tr("A seleção inclui despesas pendentes ou rejeitadas.")}</span>
              )}
            </div>
            {attachmentResult && <div className="text-xs text-success">{attachmentResult}</div>}
            <AlertDialog open={confirmDownload} onOpenChange={setConfirmDownload}>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>{tr("Incluir despesas não aprovadas?")}</AlertDialogTitle>
                  <AlertDialogDescription>
                    {tr("A seleção inclui")} {selectionSummary.byStatus.pendente ?? 0} {tr("pendente(s) e")}{" "}
                    {selectionSummary.byStatus.rejeitada ?? 0} {tr("rejeitada(s). Os comprovantes destas despesas também entram no pacote. Deseja continuar?")}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>{tr("Cancelar")}</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() => {
                      setConfirmDownload(false);
                      void downloadAttachments();
                    }}
                  >
                    {tr("Baixar mesmo assim")}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        )}
        {isLoading ? (
          <p className="text-sm text-muted-foreground">{tr("Carregando…")}</p>
        ) : decided.length === 0 && pending.length === 0 ? (
          <p className="text-sm text-muted-foreground">{tr("Sem despesas registadas.")}</p>
        ) : (
          <ul className="divide-y divide-border">
            {(isManager ? decided : filtered).map((r) => (
              <RecordHistoryMenu key={r.id} entityType="expense" entityId={r.id} title={r.reason}>
              <li data-expense-id={r.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <div className="font-medium">
                    {isManager ? (names[r.user_id] ?? tr("Colaborador")) : tr("Você")} · {fmtEur(r.amount)}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {fmtDate(r.expense_date)} · {r.reason}
                    {r.decision_reason ? ` · ${r.decision_reason}` : ""}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {r.attachment_path && (
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => openAttachment(r.attachment_path!)}
                      title={tr("Abrir anexo")}
                    >
                      <Download className="h-4 w-4" />
                    </Button>
                  )}
                  {/* SUP-331: só o estado atual; mudar estado/infos no lápis. */}
                  <span
                    data-testid="expense-stage"
                    className={`rounded-full px-2 py-0.5 text-xs ${STAGE_TONE[expenseStage(r)]}`}
                  >
                    {tr(STAGE_LABEL[expenseStage(r)])}
                  </span>
                  {r.payroll_year && r.payroll_month ? (
                    <span
                      data-testid="expense-payroll-month"
                      className="rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary-ink"
                      title={tr("Incluída no Resumo para pagamento deste mês")}
                    >
                      {tr("Pagamento")} {String(r.payroll_month).padStart(2, "0")}/{r.payroll_year}
                    </span>
                  ) : null}
                  {isManager && (
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => openEditExpense(r)}
                      title={tr("Editar despesa e estado")}
                      aria-label={tr("Editar despesa")}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                  )}
                  {((r.status === "pendente" && r.user_id === user?.id) ||
                    (isManager &&
                      r.status === "aprovada" &&
                      (r.payment_status ?? "aguardando_pagamento") === "aguardando_pagamento")) && (
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => setDeleteTarget(r)}
                      title={tr("Excluir despesa")}
                      aria-label={tr("Excluir despesa")}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </li>
              </RecordHistoryMenu>
            ))}
          </ul>
        )}
      </section>
      <AlertDialog
        open={!!editingExpense}
        onOpenChange={(open) => {
          if (!open && !updateExpense.isPending) setEditingExpense(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{tr("Editar despesa")}</AlertDialogTitle>
            <AlertDialogDescription>
              {editingExpense
                ? editingExpense.status === "aprovada"
                  ? tr("Estado atual: {{stage}}. Pode mudar o estado e as informações.", { stage: tr(STAGE_LABEL[expenseStage(editingExpense)]) })
                  : tr("Estado atual: {{stage}}. Para aprovar ou rejeitar use os botões da despesa pendente.", { stage: tr(STAGE_LABEL[expenseStage(editingExpense)]) })
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {editingExpense?.status === "aprovada" && editingExpense.payment_status === "paga" && (
            <p className="rounded-md bg-warning/10 p-2 text-xs text-warning">
              {tr("Esta despesa já está marcada como paga. Confirme se o novo valor corresponde ao pagamento feito.")}
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            {editingExpense?.status === "aprovada" && (
              <div className="space-y-1.5 sm:col-span-2" data-testid="expense-stage-select">
                <Label>{tr("Estado")}</Label>
                <Select value={editStage} onValueChange={(v) => setEditStage(v as ExpenseStage)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {APPROVED_STAGES.map((st) => (
                      <SelectItem key={st} value={st}>
                        {tr(STAGE_LABEL[st])}
                      </SelectItem>
                    ))}
                    {expenseStage(editingExpense) !== "paga" && (
                      <SelectItem value="pendente">{tr("Voltar a Pendente (reverter aprovação)")}</SelectItem>
                    )}
                  </SelectContent>
                </Select>
                {editStage === "pendente" && (
                  <p className="text-xs text-muted-foreground">
                    {tr("A despesa volta a Pendente; depois pode aprovar ou rejeitar de novo. Data, valor, motivo e comprovante não mudam.")}
                  </p>
                )}
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="edit-expense-date">{tr("Data")}</Label>
              <Input
                id="edit-expense-date"
                type="date"
                value={editDate}
                onChange={(e) => setEditDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-expense-amount">{tr("Valor (€)")}</Label>
              <Input
                id="edit-expense-amount"
                inputMode="decimal"
                value={editAmount}
                onChange={(e) => setEditAmount(e.target.value)}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="edit-expense-reason">{tr("Motivo")}</Label>
              <Input
                id="edit-expense-reason"
                maxLength={250}
                value={editReason}
                onChange={(e) => setEditReason(e.target.value)}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="edit-expense-notes">{tr("Observações")}</Label>
              <Textarea
                id="edit-expense-notes"
                rows={3}
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
              />
            </div>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={updateExpense.isPending}>{tr("Cancelar")}</AlertDialogCancel>
            <Button type="button" onClick={() => updateExpense.mutate()} disabled={updateExpense.isPending}>
              {updateExpense.isPending ? tr("A guardar...") : tr("Guardar alterações")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open && !remove.isPending) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{tr("Excluir despesa?")}</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTarget
                ? `${deleteTarget.reason} · ${Number(deleteTarget.amount).toFixed(2).replace(".", ",")} € · ${tr(STATUS_LABEL[deleteTarget.status])}. ${tr("A despesa e o comprovante serão apagados e não podem ser recuperados.")}`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={remove.isPending}>{tr("Cancelar")}</AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              disabled={remove.isPending || !deleteTarget}
              onClick={() => deleteTarget && remove.mutate(deleteTarget)}
            >
              {remove.isPending ? tr("A excluir...") : tr("Excluir")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function PendingRow({
  row,
  name,
  onApprove,
  onReject,
  onOpen,
}: {
  row: ExpenseRow;
  name: string;
  onApprove: () => void;
  onReject: (reason: string) => void;
  onOpen: (path: string) => void;
}) {
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  return (
    <RecordHistoryMenu entityType="expense" entityId={row.id} title={row.reason}>
    <li data-expense-id={row.id} className="rounded-lg border border-border bg-card p-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="font-medium">
            {name} · {fmtEur(row.amount)}
          </div>
          <div className="text-xs text-muted-foreground">
            {fmtDate(row.expense_date)} · {row.reason}
            {row.notes ? ` · ${row.notes}` : ""}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {row.attachment_path && (
            <Button size="sm" variant="ghost" onClick={() => onOpen(row.attachment_path!)}>
              <Download className="h-4 w-4" /> {tr("Anexo")}
            </Button>
          )}
          {!rejecting && (
            <>
              <Button size="sm" onClick={onApprove}>
                <Check className="h-4 w-4" /> {tr("Aprovar")}
              </Button>
              <Button size="sm" variant="outline" onClick={() => setRejecting(true)}>
                <XIcon className="h-4 w-4" /> {tr("Rejeitar")}
              </Button>
            </>
          )}
        </div>
      </div>
      {rejecting && (
        <div className="mt-3 space-y-2">
          <Label htmlFor={`rj-${row.id}`}>{tr("Motivo da rejeição")}</Label>
          <Textarea id={`rj-${row.id}`} value={reason} onChange={(e) => setReason(e.target.value)} rows={2} />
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
            <Button size="sm" variant="destructive" disabled={!reason.trim()} onClick={() => onReject(reason.trim())}>
              {tr("Confirmar rejeição")}
            </Button>
          </div>
        </div>
      )}
    </li>
    </RecordHistoryMenu>
  );
}
