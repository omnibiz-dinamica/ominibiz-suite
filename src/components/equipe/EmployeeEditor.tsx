import { useEffect, useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ModalBody, ModalFooter, ModalTabsBar } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { toast } from "sonner";
import { Check, ChevronDown, FileSpreadsheet, Loader2, Plus, IdCard, Building2, MapPin } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ModalSection } from "@/components/ui/dialog";
import { EMPLOYEE_PAYMENT_TYPES, PAYMENT_TYPE_LABEL, type PaymentType } from "@/lib/compensation";
import { lastNameLabel, splitFullName, useCompanyCountry } from "@/lib/person-name";
import { EmployeeHistoryTab } from "@/components/equipe/EmployeeHistoryTab";
import { EmployeeDocumentsPanel } from "@/components/equipe/EmployeeDocumentsPanel";
import { EmployeeAttachmentsTab } from "@/components/equipe/EmployeeAttachmentsTab";
import { ExitTasksDialog } from "@/components/equipe/ExitTasksDialog";
import { exportEmployees } from "@/lib/employee-export";
import { LEAVE_TYPES, leaveErrorMessage, validateLeave } from "@/lib/employee-status";


/**
 * Tabbed employee editor for the Equipe module.
 * Uses partial updates on `profiles` and a separate table `employee_attachments`
 * + Supabase Storage bucket `employee-docs`.
 * A assinatura e o visto do funcionário não aparecem aqui: só ele os gere, no Perfil
 * (a folha de ponto continua a usá-los).
 */

type Role = "manager" | "employee" | "owner" | "super_admin";

export interface EmployeeEditorProps {
  userId: string;
  companyId: string;
  currentEmail?: string | null;
  currentRole: Role;
  sectorOptions?: string[];
  /** Aba aberta ao entrar (ex.: "historico" vindo de um aviso). */
  initialTab?: string;
  /** 02/12/2026: arquivos largados na linha do utilizador (lista Usuários). */
  initialFiles?: File[] | null;
  onDone: () => void;
}

// Loose record type — generated supabase types may lag behind new columns.
type ProfileRow = Record<string, unknown> & { id: string };

export function EmployeeEditor({
  userId,
  companyId,
  currentEmail,
  currentRole,
  sectorOptions = [],
  initialTab,
  initialFiles,
  onDone,
}: EmployeeEditorProps) {
  const qc = useQueryClient();
  const { isOwner, isSuperAdmin, isManager } = useAuth();
  const canEditDocs = !!(isOwner || isSuperAdmin || isManager);

  const { data: profile, isLoading } = useQuery({
    queryKey: ["employee-profile", userId],
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("*").eq("id", userId).single();
      if (error) throw error;
      return data as unknown as ProfileRow;
    },
  });

  const { data: companies = [] } = useQuery({
    queryKey: ["companies-list-all"],
    queryFn: async () => {
      const { data, error } = await supabase.from("companies").select("id, name").order("name");
      if (error) throw error;
      return data ?? [];
    },
  });

  const [tab, setTab] = useState(initialTab ?? "dados");
  // 02/12/2026: largar arquivos em qualquer parte da ficha → abre "Anexos" com eles na lista.
  const [droppedFiles, setDroppedFiles] = useState<{ files: File[]; nonce: number } | null>(() =>
    initialFiles && initialFiles.length > 0 ? { files: initialFiles, nonce: Date.now() } : null,
  );
  const [fileDragOver, setFileDragOver] = useState(false);
  const isFileDrag = (e: React.DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes("Files");
  // 05/12/2026: a moldura nunca fica presa — limpa quando o arrasto acaba em qualquer sítio
  // (largado fora da ficha, Esc, ou largado na caixa dos Anexos, que não deixa o evento subir).
  useEffect(() => {
    if (!fileDragOver) return;
    const clear = () => setFileDragOver(false);
    window.addEventListener("dragend", clear);
    window.addEventListener("drop", clear, true);
    return () => {
      window.removeEventListener("dragend", clear);
      window.removeEventListener("drop", clear, true);
    };
  }, [fileDragOver]);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);

  const runExport = async () => {
    setExporting(true);
    try {
      const r = await exportEmployees({ companyId, profileId: userId });
      toast.success(
        r.attachments || r.failed
          ? `Exportado com ${r.attachments} anexo(s)${r.failed ? ` · ${r.failed} não foi possível baixar` : ""}.`
          : "Exportado.",
      );
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setExporting(false);
    }
  };

  /** Footer submit target per tab (tabs without a form keep their inline actions). */
  const TAB_FORMS: Record<string, { id: string; label: string }> = {
    dados: { id: "employee-dados-form", label: "Salvar dados gerais" },
    rh: { id: "employee-rh-form", label: "Salvar dados de contabilidade" },
    docs: { id: "employee-docs-form", label: "Salvar documentos" },
    fin: { id: "employee-fin-form", label: "Salvar financeiro" },
  };
  const footerAction = TAB_FORMS[tab];

  if (isLoading || !profile) {
    return <div className="p-6 py-10 text-center text-sm text-muted-foreground">Carregando…</div>;
  }

  const save = async (patch: Record<string, unknown>, msg = "Salvo") => {
    setSaving(true);
    try {
      await runSave(patch, msg);
    } finally {
      setSaving(false);
    }
  };

  const runSave = async (patch: Record<string, unknown>, msg = "Salvo") => {
    const { error } = await (
      supabase.from("profiles") as unknown as {
        update: (p: Record<string, unknown>) => {
          eq: (c: string, v: string) => Promise<{ error: { message: string } | null }>;
        };
      }
    )
      .update(patch)
      .eq("id", userId);
    if (error) throw new Error(error.message);
    toast.success(msg);
    qc.invalidateQueries({ queryKey: ["employee-profile", userId] });
    qc.invalidateQueries({ queryKey: ["team-members"] });
    qc.invalidateQueries({ queryKey: ["employee-history"] });
  };

  return (
    <Tabs
      value={tab}
      onValueChange={setTab}
      className="relative flex min-h-0 flex-1 flex-col"
      data-testid="employee-editor-dropzone"
      // Fase de captura: corre antes da caixa dos Anexos (que faz stopPropagation no drop).
      onDropCapture={() => setFileDragOver(false)}
      onDragOver={(e) => {
        if (!isFileDrag(e)) return;
        e.preventDefault();
        setFileDragOver(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
        setFileDragOver(false);
      }}
      onDrop={(e) => {
        if (!e.dataTransfer?.files?.length) return;
        e.preventDefault();
        setFileDragOver(false);
        setDroppedFiles({ files: Array.from(e.dataTransfer.files), nonce: Date.now() });
        setTab("anx");
      }}
    >
      {fileDragOver && (
        <div className="pointer-events-none absolute inset-0 z-50 grid place-items-center rounded-lg border-2 border-dashed border-primary bg-primary/10 text-sm font-medium text-primary-ink">
          Largue para anexar ao funcionário (contratos, documentos, recibos)
        </div>
      )}
      <ModalTabsBar>
        <TabsList className="grid h-auto w-full grid-cols-3 sm:grid-cols-6">
          <TabsTrigger value="dados">Dados</TabsTrigger>
          <TabsTrigger value="rh">Contabilidade/RH</TabsTrigger>
          <TabsTrigger value="docs">Documentos</TabsTrigger>
          <TabsTrigger value="fin">Financeiro</TabsTrigger>
          <TabsTrigger value="anx">Anexos</TabsTrigger>
          <TabsTrigger value="historico">Histórico</TabsTrigger>
        </TabsList>
      </ModalTabsBar>

      <ModalBody>
        <TabsContent value="dados" className="mt-0 space-y-4">
          <TabDadosGerais
            profile={profile}
            companies={companies}
            currentRole={currentRole}
            userId={userId}
            companyId={companyId}
            currentEmail={currentEmail}
            sectorOptions={sectorOptions}
            canPromoteOwner={!!(isOwner || isSuperAdmin)}
            onSave={save}
            onDone={onDone}
          />
        </TabsContent>
        <TabsContent value="rh" className="mt-0 space-y-4">
          <TabRH profile={profile} onSave={save} companyId={companyId} />
        </TabsContent>
        <TabsContent value="docs" className="mt-0 space-y-4">
          <TabDocs profile={profile} onSave={save} />
          {/* 06/12/2026 SUP-352: Limosa, outros documentos e histórico (fora do formulário). */}
          <EmployeeDocumentsPanel userId={userId} companyId={companyId} canEdit={canEditDocs} />
        </TabsContent>
        <TabsContent value="fin" className="mt-0 space-y-4">
          <TabFinanceiro profile={profile} onSave={save} />
        </TabsContent>
        <TabsContent value="anx" className="mt-0 space-y-4">
          <EmployeeAttachmentsTab
            userId={userId}
            companyId={companyId}
            incoming={droppedFiles}
            onIncomingConsumed={() => setDroppedFiles(null)}
          />
        </TabsContent>
        <TabsContent value="historico" className="mt-0 space-y-4">
          <EmployeeHistoryTab userId={userId} companyId={companyId} />
        </TabsContent>
      </ModalBody>

      <ModalFooter>
        <Button
          type="button"
          variant="ghost"
          className="sm:mr-auto"
          disabled={exporting}
          onClick={() => void runExport()}
          title="Baixar os dados deste funcionário em Excel, com os anexos"
        >
          {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSpreadsheet className="h-4 w-4" />}
          {exporting ? "A exportar…" : "Exportar Excel"}
        </Button>
        <Button type="button" variant="outline" onClick={onDone}>
          Fechar
        </Button>
        {footerAction && (
          <Button type="submit" form={footerAction.id} disabled={saving}>
            {saving ? "Salvando…" : footerAction.label}
          </Button>
        )}
      </ModalFooter>
    </Tabs>
  );
}

/* ----------------------------- helpers ------------------------------ */

function str(v: unknown): string {
  return typeof v === "string" ? v : v == null ? "" : String(v);
}
function num(v: unknown): string {
  return typeof v === "number" ? String(v) : str(v);
}
function toNullableNumber(s: string): number | null {
  if (s.trim() === "") return null;
  const n = Number(s.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}
function toNullableString(s: string): string | null {
  return s.trim() === "" ? null : s.trim();
}
function toNullableDate(s: string): string | null {
  return s.trim() === "" ? null : s;
}

/* --------------------------- Aba 1 ---------------------------------- */

function TabDadosGerais({
  profile,
  companies,
  currentRole,
  userId,
  companyId,
  currentEmail,
  sectorOptions,
  canPromoteOwner,
  onSave,
  onDone,
}: {
  profile: ProfileRow;
  companies: { id: string; name: string }[];
  currentRole: Role;
  userId: string;
  companyId: string;
  currentEmail?: string | null;
  sectorOptions: string[];
  canPromoteOwner: boolean;
  onSave: (p: Record<string, unknown>, msg?: string) => Promise<void>;
  onDone: () => void;
}) {
  const initialName = splitFullName(str(profile.full_name));
  const [firstName, setFirstName] = useState(str(profile.first_name) || initialName.first);
  const [lastName, setLastName] = useState(
    profile.first_name || profile.last_name ? str(profile.last_name) : initialName.last,
  );
  const companyCountry = useCompanyCountry(companyId);
  const [phone, setPhone] = useState(str(profile.phone));
  const [companyPrimary, setCompanyPrimary] = useState(str(profile.company_id_primary) || companyId);
  const [jobTitle, setJobTitle] = useState(str(profile.job_title));
  const [teamNumber, setTeamNumber] = useState(num(profile.team_number));
  const [sector, setSector] = useState(str(profile.sector));
  const [addressBe, setAddressBe] = useState(str(profile.address_be));
  const [status, setStatus] = useState(str(profile.status) || (profile.is_active === false ? "inativo" : "ativo"));
  // SUP-353: só oferece "Em licença" quando o banco já tem os campos (SQL estado_licenca aplicado).
  const leaveSupported = Object.prototype.hasOwnProperty.call(profile, "leave_type");
  const [leaveType, setLeaveType] = useState(str(profile.leave_type));
  const [leaveStart, setLeaveStart] = useState(str(profile.leave_start));
  const [leaveUntil, setLeaveUntil] = useState(str(profile.leave_until));
  const [leaveNote, setLeaveNote] = useState(str(profile.leave_note));
  const [role, setRole] = useState<Role>(currentRole);
  const [loading, setLoading] = useState(false);

  return (
    <form
      id="employee-dados-form"
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (status === "licenca") {
          const errors = validateLeave({ leave_type: leaveType, leave_start: leaveStart, leave_until: leaveUntil });
          if (errors.length > 0) {
            toast.error(errors.join(" "));
            return;
          }
        }
        setLoading(true);
        try {
          await onSave({
            first_name: toNullableString(firstName),
            last_name: toNullableString(lastName),
            full_name: toNullableString([firstName.trim(), lastName.trim()].filter(Boolean).join(" ")),
            phone: toNullableString(phone),
            company_id_primary: toNullableString(companyPrimary),
            job_title: toNullableString(jobTitle),
            team_number: teamNumber ? Number(teamNumber) : null,
            sector: toNullableString(sector),
            address_be: toNullableString(addressBe),
            status,
            // Em licença continua ativo (acesso, recibos, folhas); só "inativo" desliga.
            is_active: status !== "inativo",
            ...(status === "licenca"
              ? {
                  leave_type: leaveType,
                  leave_start: leaveStart,
                  leave_until: toNullableString(leaveUntil),
                  leave_note: toNullableString(leaveNote),
                }
              : {}),
          });
          if (role !== currentRole) {
            const { error } = await (
              supabase.rpc as unknown as (
                fn: string,
                args: Record<string, unknown>,
              ) => Promise<{ error: { message: string } | null }>
            )("set_member_role", {
              _user_id: userId,
              _company_id: companyId,
              _role: role,
            });
            if (error) throw new Error(error.message);
          }
          onDone();
        } catch (err) {
          toast.error(leaveErrorMessage((err as Error).message));
        } finally {
          setLoading(false);
        }
      }}
    >
      <ModalSection title="Identificação" icon={IdCard}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Primeiro nome">
            <Input maxLength={75} value={firstName} onChange={(e) => setFirstName(e.target.value)} />
          </Field>
          <Field label={lastNameLabel(companyCountry)}>
            <Input maxLength={75} value={lastName} onChange={(e) => setLastName(e.target.value)} />
          </Field>
          <Field label="Telefone">
            <Input maxLength={40} value={phone} onChange={(e) => setPhone(e.target.value)} />
          </Field>
        </div>
        <Field label="E-mail de acesso">
          <Input
            type="email"
            value={currentEmail ?? ""}
            readOnly
            disabled
            placeholder="E-mail de cadastro indisponível"
          />
          <p className="text-xs text-muted-foreground">
            E-mail usado no cadastro. Somente o titular pode solicitar a alteração no próprio Perfil; a troca depende de aprovação.
          </p>
        </Field>
      </ModalSection>

      <ModalSection title="Organização e acesso" icon={Building2}>
        <Field label="Empresa">
          <Select value={companyPrimary || "none"} onValueChange={(v) => setCompanyPrimary(v === "none" ? "" : v)}>
            <SelectTrigger>
              <SelectValue placeholder="Selecione" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">— sem empresa principal —</SelectItem>
              {companies.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Cargo / Função">
            <Input maxLength={120} value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} />
          </Field>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {/* Ticket 172: dois campos pesquisáveis — número da equipa e Setor com nome. */}
          <Field label="Equipa (nº, opcional)">
            <Select value={teamNumber || "none"} onValueChange={(v) => setTeamNumber(v === "none" ? "" : v)}>
              <SelectTrigger>
                <SelectValue placeholder="—" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">— sem equipa —</SelectItem>
                {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                  <SelectItem key={n} value={String(n)}>
                    Equipa {n}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Setor (ex.: COIFAS, HAPPYKOTS)">
            <SectorPicker value={sector} options={sectorOptions} onChange={setSector} />
          </Field>
          <Field label="Status">
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ativo">Ativo</SelectItem>
                {(leaveSupported || status === "licenca") && <SelectItem value="licenca">Em licença</SelectItem>}
                <SelectItem value="inativo">Inativo</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </div>
        {status === "licenca" && (
          <div className="grid gap-3 rounded-lg border border-amber-300 bg-amber-50/50 p-3 sm:grid-cols-2" data-testid="leave-fields">
            <Field label="Tipo de licença *">
              <Select value={leaveType || "none"} onValueChange={(v) => setLeaveType(v === "none" ? "" : v)}>
                <SelectTrigger>
                  <SelectValue placeholder="Escolha" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">— escolha —</SelectItem>
                  {LEAVE_TYPES.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Observação">
              <Input maxLength={200} value={leaveNote} onChange={(e) => setLeaveNote(e.target.value)} />
            </Field>
            <Field label="Início *">
              <Input type="date" value={leaveStart} onChange={(e) => setLeaveStart(e.target.value)} />
            </Field>
            <Field label="Até (último dia)">
              <Input type="date" value={leaveUntil} onChange={(e) => setLeaveUntil(e.target.value)} />
            </Field>
            <p className="text-xs text-muted-foreground sm:col-span-2">
              Durante a licença o colaborador continua ativo (acesso, recibos e folhas). As tarefas desses dias não
              contam como falta automática e, ao criar tarefas para ele, o sistema pede confirmação. No dia seguinte ao
              fim, volta sozinho a "Ativo" e a gestão é avisada.
            </p>
          </div>
        )}
        <Field label="Papel no sistema">
          <Select value={role} onValueChange={(v) => setRole(v as Role)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="employee">Funcionário</SelectItem>
              <SelectItem value="manager">Gestor</SelectItem>
              {canPromoteOwner && <SelectItem value="owner">Owner</SelectItem>}
            </SelectContent>
          </Select>
        </Field>
      </ModalSection>

      <ModalSection title="Morada" icon={MapPin}>
        <Field label="Morada">
          <Textarea rows={2} value={addressBe} onChange={(e) => setAddressBe(e.target.value)} />
        </Field>
      </ModalSection>

    </form>
  );
}

/* --------------------------- Aba 2 ---------------------------------- */

function TabRH({
  profile,
  onSave,
  companyId,
}: {
  profile: ProfileRow;
  onSave: (p: Record<string, unknown>, msg?: string) => Promise<void>;
  companyId: string;
}) {
  // SUP-308: só envia o campo novo quando o banco já o tem (antes do SQL não quebra).
  const hasAccessField = "access_authorized_until" in profile;
  const [exitTasksOpen, setExitTasksOpen] = useState(false);
  const [f, setF] = useState({
    hire_date: str(profile.hire_date),
    termination_date: str(profile.termination_date),
    access_authorized_until: str(profile.access_authorized_until),
    birth_date: str(profile.birth_date),
    marital_status: str(profile.marital_status),
    dependents_count: num(profile.dependents_count),
    tax_id_nif: str(profile.tax_id_nif),
    social_security_niss: str(profile.social_security_niss),
    nationality: str(profile.nationality),
    tax_country: str(profile.tax_country),
    contract_type: str(profile.contract_type),
    weekly_contracted_hours: num(profile.weekly_contracted_hours),
    contract_renewal_date: str(profile.contract_renewal_date),
  });
  const upd = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));
  const [loading, setLoading] = useState(false);
  return (
    <form
      id="employee-rh-form"
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
          await onSave(
            {
              hire_date: toNullableDate(f.hire_date),
              termination_date: toNullableDate(f.termination_date),
              birth_date: toNullableDate(f.birth_date),
              marital_status: toNullableString(f.marital_status),
              dependents_count: f.dependents_count ? Number(f.dependents_count) : null,
              tax_id_nif: toNullableString(f.tax_id_nif),
              social_security_niss: toNullableString(f.social_security_niss),
              nationality: toNullableString(f.nationality),
              tax_country: toNullableString(f.tax_country),
              contract_type: toNullableString(f.contract_type),
              weekly_contracted_hours: toNullableNumber(f.weekly_contracted_hours),
              contract_renewal_date: toNullableDate(f.contract_renewal_date),
              ...(hasAccessField
                ? { access_authorized_until: f.termination_date ? toNullableDate(f.access_authorized_until) : null }
                : {}),
            },
            "Dados de contabilidade salvos",
          );
          // SUP-308: nova data de saída → mostrar as tarefas depois dela para o gestor decidir.
          if (f.termination_date && f.termination_date !== str(profile.termination_date)) setExitTasksOpen(true);
        } catch (err) {
          toast.error((err as Error).message);
        } finally {
          setLoading(false);
        }
      }}
    >
      {/* Ordem fixa pedida pela Contabilidade */}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Data de admissão">
          <Input type="date" value={f.hire_date} onChange={upd("hire_date")} />
        </Field>
        <Field label="Data de rescisão">
          <Input type="date" value={f.termination_date} onChange={upd("termination_date")} />
        </Field>
      </div>
      {f.termination_date && (
        <div className="space-y-2 rounded-lg border border-warning/40 bg-warning/10 p-3 text-xs" data-testid="exit-box">
          <p>
            A partir da data de rescisão deixa de receber tarefas e de entrar no sistema. Continua visível para a gestão
            durante o período de fecho de contas (Empresa › Saída de funcionários) e depois passa a Inativo.
          </p>
          {hasAccessField && (
            <Field label="Acesso ao sistema autorizado até (opcional)">
              <Input
                type="date"
                value={f.access_authorized_until}
                min={f.termination_date}
                onChange={upd("access_authorized_until")}
              />
            </Field>
          )}
          {str(profile.termination_date) && (
            <Button type="button" size="sm" variant="outline" onClick={() => setExitTasksOpen(true)}>
              Ver tarefas depois da saída
            </Button>
          )}
        </div>
      )}
      {exitTasksOpen && (f.termination_date || str(profile.termination_date)) && (
        <ExitTasksDialog
          open={exitTasksOpen}
          onOpenChange={setExitTasksOpen}
          userId={profile.id}
          companyId={companyId}
          terminationDate={f.termination_date || str(profile.termination_date)}
        />
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="NIF">
          <Input value={f.tax_id_nif} onChange={upd("tax_id_nif")} />
        </Field>
        <Field label="NISS">
          <Input value={f.social_security_niss} onChange={upd("social_security_niss")} />
        </Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Data de nascimento">
          <Input type="date" value={f.birth_date} onChange={upd("birth_date")} />
        </Field>
        <Field label="Estado civil">
          <Select
            value={f.marital_status || "none"}
            onValueChange={(v) => setF((s) => ({ ...s, marital_status: v === "none" ? "" : v }))}
          >
            <SelectTrigger>
              <SelectValue placeholder="—" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">—</SelectItem>
              <SelectItem value="solteiro">Solteiro(a)</SelectItem>
              <SelectItem value="casado">Casado(a)</SelectItem>
              <SelectItem value="uniao_facto">União de facto</SelectItem>
              <SelectItem value="divorciado">Divorciado(a)</SelectItem>
              <SelectItem value="viuvo">Viúvo(a)</SelectItem>
            </SelectContent>
          </Select>
        </Field>
        <Field label="Nº dependentes">
          <Input type="number" min="0" value={f.dependents_count} onChange={upd("dependents_count")} />
        </Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Tipo de contrato">
          <Select
            value={f.contract_type || "none"}
            onValueChange={(v) => setF((s) => ({ ...s, contract_type: v === "none" ? "" : v }))}
          >
            <SelectTrigger>
              <SelectValue placeholder="—" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">—</SelectItem>
              <SelectItem value="sem_termo">Sem termo</SelectItem>
              <SelectItem value="termo_certo">Termo certo</SelectItem>
              <SelectItem value="termo_incerto">Termo incerto</SelectItem>
              <SelectItem value="prestacao_servicos">Prestação de serviços</SelectItem>
              <SelectItem value="estagio">Estágio</SelectItem>
              <SelectItem value="outro">Outro</SelectItem>
            </SelectContent>
          </Select>
        </Field>
        <Field label="Horas contratadas (semana)">
          <Input type="number" step="0.5" value={f.weekly_contracted_hours} onChange={upd("weekly_contracted_hours")} />
        </Field>
        <Field label="Data de renovação do contrato">
          <Input type="date" value={f.contract_renewal_date} onChange={upd("contract_renewal_date")} />
        </Field>
      </div>
      <details className="rounded-lg border border-border/60 bg-muted/30 p-3">
        <summary className="cursor-pointer text-xs font-medium text-muted-foreground">Informação complementar</summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Field label="Nacionalidade">
            <Input value={f.nationality} onChange={upd("nationality")} placeholder="Ex.: Portuguesa" />
          </Field>
          <Field label="País fiscal">
            <Input value={f.tax_country} onChange={upd("tax_country")} placeholder="Ex.: PT" />
          </Field>
        </div>
      </details>
      <p className="text-xs text-muted-foreground">
        Sistema alerta automaticamente 30 dias antes da renovação do contrato no Dashboard RH e em Notificações.
      </p>
    </form>
  );
}

/* --------------------------- Aba 3 ---------------------------------- */

function TabDocs({
  profile,
  onSave,
}: {
  profile: ProfileRow;
  onSave: (p: Record<string, unknown>, msg?: string) => Promise<void>;
}) {
  const [f, setF] = useState({
    main_doc_type: str(profile.main_doc_type) || "CC",
    main_doc_number: str(profile.main_doc_number),
    main_doc_expires_at: str(profile.main_doc_expires_at),
    official_address: str(profile.official_address),
    a1_number: str(profile.a1_number),
    a1_expires_at: str(profile.a1_expires_at),
    driver_license_number: str(profile.driver_license_number),
    driver_license_expires_at: str(profile.driver_license_expires_at),
    passport_number: str(profile.passport_number),
    passport_expires_at: str(profile.passport_expires_at),
    health_card_number: str(profile.health_card_number),
    health_card_expires_at: str(profile.health_card_expires_at),
    occ_health_last_at: str(profile.occ_health_last_at),
    occ_health_next_at: str(profile.occ_health_next_at),
  });
  const upd = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));
  const [loading, setLoading] = useState(false);
  return (
    <form
      id="employee-docs-form"
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
          await onSave(
            {
              main_doc_type: f.main_doc_type,
              main_doc_number: toNullableString(f.main_doc_number),
              main_doc_expires_at: toNullableDate(f.main_doc_expires_at),
              official_address: toNullableString(f.official_address),
              a1_number: toNullableString(f.a1_number),
              a1_expires_at: toNullableDate(f.a1_expires_at),
              driver_license_number: toNullableString(f.driver_license_number),
              driver_license_expires_at: toNullableDate(f.driver_license_expires_at),
              passport_number: toNullableString(f.passport_number),
              passport_expires_at: toNullableDate(f.passport_expires_at),
              health_card_number: toNullableString(f.health_card_number),
              health_card_expires_at: toNullableDate(f.health_card_expires_at),
              occ_health_last_at: toNullableDate(f.occ_health_last_at),
              occ_health_next_at: toNullableDate(f.occ_health_next_at),
            },
            "Documentos salvos",
          );
        } catch (err) {
          toast.error((err as Error).message);
        } finally {
          setLoading(false);
        }
      }}
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Tipo doc principal">
          <Select value={f.main_doc_type} onValueChange={(v) => setF((s) => ({ ...s, main_doc_type: v }))}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="CC">Cartão de Cidadão</SelectItem>
              <SelectItem value="TR">Título de Residência</SelectItem>
            </SelectContent>
          </Select>
        </Field>
        <Field label="Número">
          <Input value={f.main_doc_number} onChange={upd("main_doc_number")} />
        </Field>
        <Field label="Validade">
          <Input type="date" value={f.main_doc_expires_at} onChange={upd("main_doc_expires_at")} />
        </Field>
      </div>
      <Field label="Morada oficial">
        <Textarea rows={2} value={f.official_address} onChange={upd("official_address")} />
      </Field>
      <DocPair
        label="A1"
        num={f.a1_number}
        date={f.a1_expires_at}
        onNum={upd("a1_number")}
        onDate={upd("a1_expires_at")}
      />
      <DocPair
        label="Carta de condução"
        num={f.driver_license_number}
        date={f.driver_license_expires_at}
        onNum={upd("driver_license_number")}
        onDate={upd("driver_license_expires_at")}
      />
      <DocPair
        label="Passaporte"
        num={f.passport_number}
        date={f.passport_expires_at}
        onNum={upd("passport_number")}
        onDate={upd("passport_expires_at")}
      />
      <DocPair
        label="Cartão de saúde"
        num={f.health_card_number}
        date={f.health_card_expires_at}
        onNum={upd("health_card_number")}
        onDate={upd("health_card_expires_at")}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Medicina trabalho — última">
          <Input type="date" value={f.occ_health_last_at} onChange={upd("occ_health_last_at")} />
        </Field>
        <Field label="Medicina trabalho — próxima">
          <Input type="date" value={f.occ_health_next_at} onChange={upd("occ_health_next_at")} />
        </Field>
      </div>
    </form>
  );
}

function DocPair({
  label,
  num,
  date,
  onNum,
  onDate,
}: {
  label: string;
  num: string;
  date: string;
  onNum: (e: { target: { value: string } }) => void;
  onDate: (e: { target: { value: string } }) => void;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <div className="text-sm font-medium pt-7 text-muted-foreground">{label}</div>
      <Field label="Número">
        <Input value={num} onChange={onNum} />
      </Field>
      <Field label="Validade">
        <Input type="date" value={date} onChange={onDate} />
      </Field>
    </div>
  );
}

/* --------------------------- Aba 4 ---------------------------------- */

function TabFinanceiro({
  profile,
  onSave,
}: {
  profile: ProfileRow;
  onSave: (p: Record<string, unknown>, msg?: string) => Promise<void>;
}) {
  const [payModel, setPayModel] = useState<PaymentType>(() => {
    const raw = String(profile.pay_model ?? "hourly");
    return (EMPLOYEE_PAYMENT_TYPES as string[]).includes(raw) ? (raw as PaymentType) : (raw as PaymentType);
  });
  const [f, setF] = useState({
    iban: str(profile.iban),
    swift: str(profile.swift),
    rate_hour_week: num(profile.rate_hour_week),
    rate_hour_weekend: num(profile.rate_hour_weekend),
    rate_day_be: num(profile.rate_day_be),
    rate_day_foreign: num(profile.rate_day_foreign),
    allowance_meal: num(profile.allowance_meal),
    allowance_transport: num(profile.allowance_transport),
    allowance_rent: num(profile.allowance_rent),
    allowance_other: num(profile.allowance_other),
    manual_hourly_rate: num(profile.manual_hourly_rate),
    manual_fixed_rate: num(profile.manual_fixed_rate),
    manual_monthly_rate: num(profile.manual_monthly_rate),
    manual_daily_rate: num(profile.manual_daily_rate),
  });
  const upd = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));

  const [loading, setLoading] = useState(false);
  return (
    <form
      id="employee-fin-form"
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
          await onSave(
            {
              iban: toNullableString(f.iban),
              swift: toNullableString(f.swift),
              rate_hour_week: toNullableNumber(f.rate_hour_week),
              rate_hour_weekend: toNullableNumber(f.rate_hour_weekend),
              rate_day_be: toNullableNumber(f.rate_day_be),
              rate_day_foreign: toNullableNumber(f.rate_day_foreign),
              allowance_meal: toNullableNumber(f.allowance_meal),
              allowance_transport: toNullableNumber(f.allowance_transport),
              allowance_rent: toNullableNumber(f.allowance_rent),
              allowance_other: toNullableNumber(f.allowance_other),
              pay_model: payModel,
              manual_hourly_rate: toNullableNumber(f.manual_hourly_rate),
              // O motor de valorização lê `manual_hour_rate`; mantemos os dois em sincronia.
              manual_hour_rate: toNullableNumber(f.manual_hourly_rate),
              manual_fixed_rate: toNullableNumber(f.manual_fixed_rate),
              manual_monthly_rate: toNullableNumber(f.manual_monthly_rate),
              manual_daily_rate: toNullableNumber(f.manual_daily_rate),
            },

            "Financeiro salvo",
          );
        } catch (err) {
          toast.error((err as Error).message);
        } finally {
          setLoading(false);
        }
      }}
    >
      <p className="text-xs text-muted-foreground">
        A folha é paga com o valor do funcionário (14/11/2026), não com o do cliente: "Valor hora — semana"
        nos dias úteis e "Valor hora — fim de semana/feriado" ao sábado, domingo e feriados (sem este,
        usa o da semana). "Valor dia — Bélgica" vale para quem recebe por dia e "Valor mês" para quem
        recebe por mês (escolha o tipo em "Pagamento do funcionário").
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="IBAN">
          <Input value={f.iban} onChange={upd("iban")} />
        </Field>
        <Field label="SWIFT">
          <Input value={f.swift} onChange={upd("swift")} />
        </Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Valor hora — semana">
          <Input type="number" step="0.01" value={f.rate_hour_week} onChange={upd("rate_hour_week")} />
        </Field>
        <Field label="Valor hora — fim de semana/feriado">
          <Input type="number" step="0.01" value={f.rate_hour_weekend} onChange={upd("rate_hour_weekend")} />
        </Field>
        <Field label="Valor dia — Bélgica">
          <Input type="number" step="0.01" value={f.rate_day_be} onChange={upd("rate_day_be")} />
        </Field>
        <Field label="Valor dia — estrangeiro">
          <Input type="number" step="0.01" value={f.rate_day_foreign} onChange={upd("rate_day_foreign")} />
        </Field>
        {/* SUP-2026-000311: valor mês junto dos outros valores (é o que a folha paga em "Por Mês"). */}
        <Field label="Valor mês">
          <Input
            type="number"
            step="0.01"
            value={f.manual_monthly_rate}
            onChange={upd("manual_monthly_rate")}
            aria-label="Valor mês"
          />
        </Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Alimentação">
          <Input type="number" step="0.01" value={f.allowance_meal} onChange={upd("allowance_meal")} />
        </Field>
        <Field label="Transporte">
          <Input type="number" step="0.01" value={f.allowance_transport} onChange={upd("allowance_transport")} />
        </Field>
        <Field label="Renda">
          <Input type="number" step="0.01" value={f.allowance_rent} onChange={upd("allowance_rent")} />
        </Field>
        <Field label="Outros">
          <Input type="number" step="0.01" value={f.allowance_other} onChange={upd("allowance_other")} />
        </Field>
      </div>
      <div className="rounded-xl border border-dashed border-border bg-muted/20 p-4">
        <div className="mb-1 text-sm font-semibold">Pagamento do funcionário</div>
        <p className="mb-3 text-xs text-muted-foreground">
          A folha usa o valor do <strong>funcionário</strong>; sem valor, o padrão da empresa. O cliente
          não muda o valor (só a folga remunerada segue o cliente). A modalidade escolhida aqui é a
          que a folha aplica. O valor hora daqui, se preenchido, tem prioridade sobre "Valor hora — semana".
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Tipo de pagamento">
            <Select value={payModel} onValueChange={(v) => setPayModel(v as PaymentType)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {EMPLOYEE_PAYMENT_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>
                    {PAYMENT_TYPE_LABEL[t]}
                  </SelectItem>
                ))}
                {!EMPLOYEE_PAYMENT_TYPES.includes(payModel) && (
                  <SelectItem value={payModel}>{PAYMENT_TYPE_LABEL[payModel] ?? payModel}</SelectItem>
                )}
              </SelectContent>
            </Select>
          </Field>

          {payModel === "hourly" && (
            <Field label="Valor Hora (€ / hora)">
              <Input
                type="number"
                step="0.01"
                placeholder="herda cliente/empresa"
                value={f.manual_hourly_rate}
                onChange={upd("manual_hourly_rate")}
              />
            </Field>
          )}
          {payModel === "daily" && (
            <Field label="Valor Diário / Fixo (€ / dia)">
              <Input
                type="number"
                step="0.01"
                placeholder="herda cliente/empresa"
                value={f.manual_daily_rate}
                onChange={upd("manual_daily_rate")}
              />
            </Field>
          )}
          {payModel === "monthly" && (
            // SUP-311: o valor mensal passou para o campo "Valor mês", acima (o mesmo dado).
            <p className="self-end text-xs text-muted-foreground">
              Por Mês paga o <strong>Valor mês</strong> indicado acima.
            </p>
          )}
          {(payModel === "fixed" || payModel === "mixed") && (
            <Field label="Valor fixo por tarefa (€ / tarefa)">
              <Input
                type="number"
                step="0.01"
                placeholder="herda cliente/empresa"
                value={f.manual_fixed_rate}
                onChange={upd("manual_fixed_rate")}
              />
            </Field>
          )}
        </div>
        <p className="mt-3 text-[11px] text-muted-foreground">
          Por Hora usa o tempo real do ponto. Por Dia / Fixo paga o valor do dia uma única vez por
          dia trabalhado — nunca multiplicado pelas horas. Por Mês é remuneração base; as horas
          continuam registadas para presença, extras e auditoria.
        </p>
      </div>

    </form>
  );
}

/* --------------------------- shared --------------------------------- */

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
    </div>
  );
}

function normalizeSector(value: string): string {
  return value
    .toLocaleLowerCase("pt-BR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function SectorPicker({
  value,
  options,
  onChange,
}: {
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const normalizedQuery = normalizeSector(query.trim());
  const filteredOptions = options.filter((option) => normalizeSector(option).includes(normalizedQuery));
  const hasExactOption = options.some((option) => normalizeSector(option) === normalizedQuery);

  return (
    <Popover open={open} onOpenChange={(nextOpen) => {
      setOpen(nextOpen);
      if (!nextOpen) setQuery("");
    }}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" role="combobox" aria-expanded={open} className="w-full justify-between font-normal">
          <span className={value ? "truncate" : "truncate text-muted-foreground"}>
            {value || "Selecionar ou criar setor"}
          </span>
          <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[min(28rem,calc(100vw-2rem))] p-0">
        <div className="border-b border-border p-2">
          <Input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Pesquisar ou criar setor"
            aria-label="Pesquisar ou criar setor"
          />
        </div>
        <div className="max-h-60 overflow-y-auto p-1">
          <button
            type="button"
            className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-muted-foreground hover:bg-accent"
            onClick={() => { onChange(""); setOpen(false); }}
          >
            <Check className={`h-4 w-4 ${!value ? "opacity-100" : "opacity-0"}`} aria-hidden />
            — sem setor —
          </button>
          {query.trim() && !hasExactOption && (
            <button
              type="button"
              className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm hover:bg-accent"
              onClick={() => { onChange(query.trim().toUpperCase()); setOpen(false); }}
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden />
              Criar setor “{query.trim().toUpperCase()}”
            </button>
          )}
          {filteredOptions.map((option) => (
            <button
              key={option}
              type="button"
              className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm hover:bg-accent"
              onClick={() => { onChange(option); setOpen(false); }}
            >
              <Check className={`h-4 w-4 ${value === option ? "opacity-100" : "opacity-0"}`} aria-hidden />
              <span className="truncate">{option}</span>
            </button>
          ))}
          {filteredOptions.length === 0 && !query.trim() && (
            <p className="px-3 py-3 text-center text-xs text-muted-foreground">Digite para criar o primeiro setor.</p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

// keep imports tidy for tree-shakers
void useMemo;
