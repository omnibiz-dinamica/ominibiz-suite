/**
 * OmniBiz · 10/12/2026 — SUP-2026-000350: notas da gestão numa tarefa.
 * Só gestores/owners/Super Admin veem e escrevem (RLS em task_manager_notes);
 * o funcionário nunca as vê. Quem escreveu edita/apaga; o owner também.
 * SQL: docs/sql/notas_gestao_tarefas_20261210_aplicar.sql
 */
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Lock, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { canEditTaskNote, noteErrorMessage, TASK_NOTE_MAX, validateTaskNote, type TaskManagerNote } from "@/lib/tasks/manager-notes";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const notesTable = () => (supabase as any).from("task_manager_notes");

const when = (iso: string) =>
  new Date(iso).toLocaleString("pt-PT", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

export function TaskManagerNotes({ taskId, companyId }: { taskId: string; companyId: string }) {
  const qc = useQueryClient();
  const { user, isManager, isOwner, isSuperAdmin } = useAuth();
  const [text, setText] = useState("");
  const [editing, setEditing] = useState<{ id: string; body: string } | null>(null);
  const key = ["task-manager-notes", taskId];
  const allowed = isManager || isOwner || isSuperAdmin;

  const notes = useQuery({
    queryKey: key,
    enabled: allowed,
    queryFn: async (): Promise<{ list: TaskManagerNote[]; ready: boolean }> => {
      const { data, error } = await notesTable()
        .select("id, body, created_by, created_by_name, created_at, updated_at")
        .eq("task_id", taskId)
        .order("created_at", { ascending: false });
      if (error) {
        if (/task_manager_notes|schema cache|does not exist/i.test(error.message)) return { list: [], ready: false };
        throw new Error(error.message);
      }
      return { list: (data ?? []) as TaskManagerNote[], ready: true };
    },
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: key });
    qc.invalidateQueries({ queryKey: ["task-manager-note-ids"] });
  };

  const add = useMutation({
    mutationFn: async (body: string) => {
      const err = validateTaskNote(body);
      if (err) throw new Error(err);
      const { error } = await notesTable().insert({ task_id: taskId, company_id: companyId, body: body.trim() });
      if (error) throw new Error(noteErrorMessage(error.message));
    },
    onSuccess: () => {
      setText("");
      toast.success("Nota da gestão guardada.");
      refresh();
    },
    onError: (e) => toast.error((e as Error).message),
  });

  const save = useMutation({
    mutationFn: async ({ id, body }: { id: string; body: string }) => {
      const err = validateTaskNote(body);
      if (err) throw new Error(err);
      const { error } = await notesTable().update({ body: body.trim() }).eq("id", id);
      if (error) throw new Error(noteErrorMessage(error.message));
    },
    onSuccess: () => {
      setEditing(null);
      toast.success("Nota alterada.");
      refresh();
    },
    onError: (e) => toast.error((e as Error).message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await notesTable().delete().eq("id", id);
      if (error) throw new Error(noteErrorMessage(error.message));
    },
    onSuccess: () => {
      toast.success("Nota apagada.");
      refresh();
    },
    onError: (e) => toast.error((e as Error).message),
  });

  if (!allowed) return null;

  return (
    <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50/50 p-3 dark:bg-amber-950/20" data-testid="task-manager-notes">
      <div>
        <Label className="flex items-center gap-1.5">
          <Lock className="h-3.5 w-3.5" aria-hidden /> Notas da gestão
        </Label>
        <p className="text-xs text-muted-foreground">Só os gestores veem. O funcionário não vê estas notas.</p>
      </div>

      {notes.isLoading ? (
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin" /> A carregar…
        </p>
      ) : notes.isError ? (
        <p className="text-xs text-destructive">Não foi possível carregar as notas ({(notes.error as Error).message}).</p>
      ) : !notes.data?.ready ? (
        <p className="text-xs text-muted-foreground">As notas da gestão ainda não estão ativas neste sistema.</p>
      ) : (
        <>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <Textarea
              value={text}
              maxLength={TASK_NOTE_MAX}
              onChange={(e) => setText(e.target.value)}
              placeholder="Ex.: perguntei ao Luc se é para manter esta tarefa; aguardo resposta."
              className="min-h-[60px]"
              data-testid="task-manager-note-input"
            />
            <Button
              type="button"
              size="sm"
              disabled={!text.trim() || add.isPending}
              onClick={() => add.mutate(text)}
              data-testid="task-manager-note-add"
            >
              {add.isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
              Guardar nota
            </Button>
          </div>
          {(notes.data?.list.length ?? 0) === 0 ? (
            <p className="text-xs text-muted-foreground">Ainda não há notas da gestão nesta tarefa.</p>
          ) : (
            <ul className="space-y-2">
              {notes.data!.list.map((n) => {
                const mine = canEditTaskNote(n, { userId: user?.id ?? null, isOwner, isSuperAdmin });
                const isEditing = editing?.id === n.id;
                return (
                  <li key={n.id} className="rounded-md border border-border bg-background px-3 py-2 text-sm">
                    {isEditing ? (
                      <div className="space-y-2">
                        <Textarea
                          value={editing.body}
                          maxLength={TASK_NOTE_MAX}
                          onChange={(e) => setEditing({ id: n.id, body: e.target.value })}
                        />
                        <div className="flex justify-end gap-2">
                          <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(null)}>
                            Voltar
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            disabled={save.isPending}
                            onClick={() => save.mutate({ id: n.id, body: editing.body })}
                          >
                            Guardar
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <p className="whitespace-pre-wrap break-words">{n.body}</p>
                        <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                          <span>
                            {n.created_by_name ?? "Gestor"} · {when(n.created_at)}
                            {n.updated_at && n.updated_at.slice(0, 16) !== n.created_at.slice(0, 16) ? " · alterada" : ""}
                          </span>
                          {mine && (
                            <span className="flex gap-1">
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                className="h-7 px-2"
                                onClick={() => setEditing({ id: n.id, body: n.body })}
                                aria-label="Editar nota"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                className="h-7 px-2 text-destructive"
                                disabled={remove.isPending}
                                onClick={() => {
                                  if (window.confirm("Apagar esta nota da gestão?")) remove.mutate(n.id);
                                }}
                                aria-label="Apagar nota"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </span>
                          )}
                        </div>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
