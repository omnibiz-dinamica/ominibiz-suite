/**
 * Diálogo de criação de ticket. Reutilizado por:
 *  - página /app/suporte (botão "Novo ticket")
 *  - botão global "Reportar problema" no header do AppLayout
 *
 * Segue as regras: max-height, header/footer fixos, scroll central.
 */
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { toast } from "sonner";
import { z } from "zod";
import { AlertCircle, LifeBuoy, Loader2, Paperclip, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalSection,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { tr } from "@/i18n";
import { useAuth } from "@/lib/auth";
import {
  ALLOWED_ATTACHMENT_MIME,
  MAX_ATTACHMENT_SIZE_BYTES,
  TICKET_PRIORITY_LABEL,
  TICKET_PRIORITY_LIST,
  TICKET_TYPE_LABEL,
  TICKET_TYPE_LIST,
  type SupportTicketPriority,
  type SupportTicketType,
} from "@/lib/support/constants";
import {
  collectTechnicalContext,
  createTicket,
  uploadAttachment,
} from "@/lib/support/tickets";
import { getSupportErrorMessage } from "@/lib/support/errors";
import { invalidateSupportCache } from "@/lib/cache/support";
import { findSimilarTickets, type SimilarResult } from "@/lib/support/similar";
import { SimilarTicketsDialog } from "@/components/support/SimilarTicketsDialog";
import {
  DESTINATION_EMOJI,
  destinationIcon,
  destinationsForCompany,
  fetchSupportDestinations,
  supportDestinationsQueryKey,
} from "@/lib/support/destinations";

const EMPLOYEE_DESTINATION_CODE = "secretary";

const schema = z.object({
  type: z.string().min(1),
  priority: z.string().min(1),
  destinationCode: z.string().min(1, "Selecione o destino do ticket"),
  title: z.string().trim().min(3, "Mínimo 3 caracteres").max(200),
  description: z.string().trim().min(5, "Mínimo 5 caracteres").max(10000),
  module: z.string().max(120).optional(),
});

const DRAFT_KEY = "omnibiz:support:new-ticket:draft:v1";

type Draft = {
  type?: string;
  priority?: string;
  destinationCode?: string;
  title?: string;
  description?: string;
  module?: string;
};

function readDraft(): Draft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return null;
    return parsed as Draft;
  } catch {
    return null;
  }
}

function clearDraft() {
  try {
    window.sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    /* ignore */
  }
}

export interface NewTicketDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Preenche automaticamente o campo módulo (ex.: "Tarefas"). */
  defaultModule?: string;
  /** Preenche automaticamente o tipo (ex.: "erro"). */
  defaultType?: SupportTicketType;
  /** Título sugerido (ex.: "Reportar problema em Tarefas"). */
  defaultTitle?: string;
}

export function NewTicketDialog({
  open,
  onOpenChange,
  defaultModule,
  defaultType,
  defaultTitle,
}: NewTicketDialogProps) {
  const { currentCompanyId, isManager, isSuperAdmin } = useAuth();
  const canChooseDestination = isManager || isSuperAdmin;
  const qc = useQueryClient();
  const nav = useNavigate();
  const route = useRouterState({ select: (s) => s.location.pathname });

  const [type, setType] = useState<SupportTicketType>(defaultType ?? "duvida");
  const [priority, setPriority] = useState<SupportTicketPriority>("normal");
  const [destinationCode, setDestinationCode] = useState<string>("");
  const [title, setTitle] = useState(defaultTitle ?? "");
  const [description, setDescription] = useState("");
  const [module, setModule] = useState(defaultModule ?? "");
  const [files, setFiles] = useState<File[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [similar, setSimilar] = useState<SimilarResult | null>(null);
  const [similarOpen, setSimilarOpen] = useState(false);


  const pageUrl = useMemo(
    () => (typeof window !== "undefined" ? window.location.href : ""),
    [open],
  );

  // Catálogo de destinos (ADR-049) — vem da base, permite novas filas sem código.
  const destinationsQ = useQuery({
    queryKey: supportDestinationsQueryKey,
    queryFn: fetchSupportDestinations,
    enabled: canChooseDestination,
    staleTime: 5 * 60 * 1000,
  });
  const destinations = destinationsQ.data ?? [];
  const selectedDestination = destinations.find((d) => d.code === destinationCode) ?? null;

  useEffect(() => {
    if (open) {
      const draft = readDraft();
      setType((draft?.type as SupportTicketType) ?? defaultType ?? "duvida");
      setPriority((draft?.priority as SupportTicketPriority) ?? "normal");
      setDestinationCode(
        canChooseDestination ? draft?.destinationCode ?? "" : EMPLOYEE_DESTINATION_CODE,
      );
      setTitle(draft?.title ?? defaultTitle ?? "");
      setDescription(draft?.description ?? "");
      setModule(draft?.module ?? defaultModule ?? "");
      setFiles([]);
      setFormError(null);
      setSimilar(null);
      setSimilarOpen(false);

    }
  }, [open, defaultType, defaultTitle, defaultModule, canChooseDestination]);

  // Rascunho persistido: anexar imagem (input file) não pode perder o que foi digitado.
  useEffect(() => {
    if (!open || typeof window === "undefined") return;
    try {
      window.sessionStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({ type, priority, destinationCode, title, description, module }),
      );
    } catch {
      /* ignore */
    }
  }, [open, type, priority, destinationCode, title, description, module]);

  const mutation = useMutation({
    mutationFn: async () => {
      if (!currentCompanyId) throw new Error("Nenhuma empresa selecionada.");
      const parsed = schema.safeParse({ type, priority, destinationCode, title, description, module });
      if (!parsed.success) {
        throw new Error(parsed.error.issues[0]?.message ?? "Dados inválidos");
      }
      const ticket = await createTicket({
        companyId: currentCompanyId,
        type,
        priority,
        destinationCode: parsed.data.destinationCode,
        title: parsed.data.title,
        description: parsed.data.description,
        module: parsed.data.module || null,
        route,
        pageUrl,
        technicalContext: collectTechnicalContext(),
      });
      // Upload dos anexos (sequencial para simplificar)
      for (const file of files) {
        await uploadAttachment(ticket.id, currentCompanyId, file);
      }
      return ticket;
    },
    onSuccess: (ticket) => {
      clearDraft();
      invalidateSupportCache(qc);
      toast.success(`Ticket ${ticket.ticket_number} criado.`);
      onOpenChange(false);
      nav({ to: "/app/suporte/$id", params: { id: ticket.id } }).catch(() => {
        nav({ to: "/app/suporte" });
      });
    },
    onError: (err: unknown) => {
      const msg = getSupportErrorMessage(err);
      setFormError(msg);
      toast.error("Falha ao criar ticket: " + msg);
    },
  });

  /**
   * Verificação de duplicados (ADR-048): antes da confirmação final, o servidor
   * procura tickets com o mesmo problema. Só se não houver nada relevante — ou se
   * o utilizador insistir no modal — é que o ticket é realmente criado.
   */
  const checkMut = useMutation({
    mutationFn: async (): Promise<SimilarResult> => {
      if (!currentCompanyId) throw new Error("Nenhuma empresa selecionada.");
      return findSimilarTickets({
        companyId: currentCompanyId,
        type,
        title,
        description,
        module: module || null,
        route,
        destinationCode: destinationCode || null,
      });
    },
  });

  async function handleSubmit() {
    setFormError(null);
    const parsed = schema.safeParse({ type, priority, destinationCode, title, description, module });
    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message ?? "Dados inválidos";
      setFormError(msg);
      toast.error(msg);
      return;
    }
    try {
      const res = await checkMut.mutateAsync();
      setSimilar(res);
      if (res.own.length > 0 || res.others.count > 0) {
        setSimilarOpen(true);
        return;
      }
    } catch {
      // A verificação é auxiliar: nunca deve impedir a abertura do ticket.
    }
    mutation.mutate();
  }


  const busy = mutation.isPending || checkMut.isPending;

  const onFileChange = (list: FileList | null) => {

    if (!list) return;
    const arr: File[] = [];
    for (const f of Array.from(list)) {
      if (!ALLOWED_ATTACHMENT_MIME.has(f.type)) {
        toast.error(`Tipo não permitido: ${f.name}`);
        continue;
      }
      if (f.size > MAX_ATTACHMENT_SIZE_BYTES) {
        toast.error(`Arquivo grande demais: ${f.name}`);
        continue;
      }
      arr.push(f);
    }
    setFiles((prev) => [...prev, ...arr].slice(0, 5));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <ModalHeader
          icon={LifeBuoy}
          title={canChooseDestination ? "Nova solicitação de suporte" : tr("Novo pedido à empresa")}
          description={
            canChooseDestination
              ? "Envie diretamente para a equipe do OmniBiz. Preencha o máximo de detalhes possível."
              : tr("O seu pedido vai para a empresa (Secretária). Explique o que precisa com o máximo de detalhes.")
          }
        />

        <ModalBody className="space-y-4">
          {!currentCompanyId && (
            <div className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
              <AlertCircle className="mt-0.5 h-4 w-4" />
              <span>Selecione uma empresa antes de abrir um ticket.</span>
            </div>
          )}

          {canChooseDestination ? (
            <ModalSection
              title="Destino do ticket *"
              description="Para quem deseja enviar este ticket? O destino é a fila de atendimento — o responsável é atribuído depois."
            >
              {destinationsQ.isLoading ? (
                <div className="text-sm text-muted-foreground">Carregando destinos…</div>
              ) : (
                <div className="grid gap-2 sm:grid-cols-3">
                  {destinationsForCompany(destinations, currentCompanyId).map((d) => {
                    const Icon = destinationIcon(d.icon);
                    const active = destinationCode === d.code;
                    return (
                      <button
                        key={d.code}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setDestinationCode(d.code)}
                        className={
                          "flex h-full flex-col gap-1 rounded-xl border p-3 text-left transition-colors " +
                          (active
                            ? "border-primary bg-primary/10 ring-1 ring-primary"
                            : "border-border bg-card hover:border-primary/50")
                        }
                      >
                        <span className="flex items-center gap-2 text-sm font-medium">
                          <Icon className="h-4 w-4 text-primary-ink" />
                          {d.label}
                        </span>
                        <span className="text-xs leading-snug text-muted-foreground">{d.description}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </ModalSection>
          ) : (
            <ModalSection
              title="Destino do ticket"
              description="O destino é definido automaticamente para a Secretária. A gestora ou o Super Admin poderá reencaminhar o ticket depois."
            >
              <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-sm font-medium">
                {DESTINATION_EMOJI[EMPLOYEE_DESTINATION_CODE]} Secretária
              </div>
            </ModalSection>
          )}

          <ModalSection title="Dados do ticket">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Tipo do pedido</Label>
                <Select value={type} onValueChange={(v) => setType(v as SupportTicketType)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {TICKET_TYPE_LIST.map((t) => (
                      <SelectItem key={t} value={t}>{TICKET_TYPE_LABEL[t]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Prioridade</Label>
                <Select value={priority} onValueChange={(v) => setPriority(v as SupportTicketPriority)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {TICKET_PRIORITY_LIST.map((p) => (
                      <SelectItem key={p} value={p}>{TICKET_PRIORITY_LABEL[p]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Título</Label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={200}
                placeholder="Resuma o problema em uma frase"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Módulo afetado (opcional)</Label>
              <Input
                value={module}
                onChange={(e) => setModule(e.target.value)}
                maxLength={120}
                placeholder="Ex.: Tarefas, Folha de ponto, Frota"
              />
            </div>
          </ModalSection>

          <ModalSection title="Mensagem">
            <div className="space-y-1.5">
              <Label>Descrição detalhada</Label>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={6}
                maxLength={10000}
                placeholder="O que aconteceu? O que você tentou fazer? Qual era o resultado esperado?"
              />
            </div>
          </ModalSection>

          <ModalSection title="Anexos" description="Imagem, PDF, documento — até 20 MB, máx. 5.">
            <input
              type="file"
              multiple
              accept={Array.from(ALLOWED_ATTACHMENT_MIME).join(",")}
              onChange={(e) => onFileChange(e.target.files)}
              className="block w-full text-sm text-muted-foreground file:mr-3 file:rounded-md file:border-0 file:bg-primary/10 file:px-3 file:py-1.5 file:text-primary-ink hover:file:bg-primary/20"
            />
            {files.length > 0 && (
              <ul className="space-y-1">
                {files.map((f, i) => (
                  <li
                    key={`${f.name}-${i}`}
                    className="flex items-center justify-between rounded border border-border bg-background px-2 py-1 text-xs"
                  >
                    <span className="flex items-center gap-2">
                      <Paperclip className="h-3 w-3" /> {f.name}
                      <span className="text-muted-foreground">
                        ({(f.size / 1024).toFixed(0)} KB)
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setFiles((prev) => prev.filter((_, idx) => idx !== i))}
                      aria-label="Remover"
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </ModalSection>

          <ModalSection title="Contexto técnico" description="Enviado automaticamente com o ticket.">
            <div className="rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
              <div>Rota atual: <span className="font-mono">{route || "-"}</span></div>
              <div className="truncate">URL: <span className="font-mono">{pageUrl || "-"}</span></div>
              <div>Nenhuma senha, token ou dado sensível é enviado.</div>
            </div>
          </ModalSection>

          <ModalSection title="Resumo" description="Confirme antes de enviar.">
            <div className="rounded-lg border border-border bg-muted/40 p-3 text-sm">
              <div className="text-xs uppercase tracking-wide text-muted-foreground">Destino</div>
              <div className="mt-0.5 font-medium">
                {selectedDestination
                  ? `${DESTINATION_EMOJI[selectedDestination.code] ?? "•"} ${selectedDestination.label}`
                  : "Ainda não selecionado"}
              </div>
              <div className="mt-2 text-xs text-muted-foreground">
                Responsável: ainda não atribuído
              </div>
            </div>
          </ModalSection>

          {formError && (
            <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
              {formError}
            </div>
          )}
        </ModalBody>

        <ModalFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={busy}>
            Cancelar
          </Button>
          <Button
            onClick={() => void handleSubmit()}
            disabled={busy || !currentCompanyId || !destinationCode}
          >
            {busy ? (
              <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> {checkMut.isPending ? "Verificando…" : "Enviando…"}</>
            ) : (
              "Enviar solicitação"
            )}
          </Button>
        </ModalFooter>
      </DialogContent>

      <SimilarTicketsDialog
        open={similarOpen}
        onOpenChange={setSimilarOpen}
        result={similar}
        creating={mutation.isPending}
        onCreateAnyway={() => {
          setSimilarOpen(false);
          mutation.mutate();
        }}
        onOpenTicket={(id) => {
          setSimilarOpen(false);
          onOpenChange(false);
          clearDraft();
          nav({ to: "/app/suporte/$id", params: { id } }).catch(() => {
            nav({ to: "/app/suporte" });
          });
        }}
        onReported={() => {
          clearDraft();
          invalidateSupportCache(qc);
          onOpenChange(false);
        }}
      />
    </Dialog>
  );
}
