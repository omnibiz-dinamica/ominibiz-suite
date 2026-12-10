/**
 * Passo 4 (10/12/2026) — lista dos pontos anulados da empresa, para o gestor
 * poder desfazer uma anulação feita por engano. A Folha · Gestão não mostra
 * pontos anulados, por isso esta lista é o único sítio onde aparecem.
 */
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Undo2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, ModalBody, ModalFooter, ModalHeader } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { formatInTz } from "@/lib/company-time";
import { PunchCorrectionDialog, type PunchCorrectionEntry } from "@/components/ponto/PunchCorrectionDialog";
import { tr } from "@/i18n";

const LIMIT = 100;

export function VoidedPunchesDialog({
  open,
  onOpenChange,
  companyId,
  timeZone,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  companyId: string | null;
  timeZone: string;
}) {
  const [restoreTarget, setRestoreTarget] = useState<PunchCorrectionEntry | null>(null);

  const q = useQuery({
    queryKey: ["punch-voided-list", companyId],
    enabled: open && !!companyId,
    queryFn: async (): Promise<PunchCorrectionEntry[]> => {
      const { data, error } = await supabase
        .from("time_entries")
        .select("id, company_id, user_id, task_id, started_at, ended_at, effective_minutes, entry_kind, voided_at, void_reason")
        .eq("company_id", companyId!)
        .not("voided_at", "is", null)
        .order("voided_at", { ascending: false })
        .limit(LIMIT);
      if (error) throw error;
      const rows = (data ?? []) as PunchCorrectionEntry[];
      const userIds = Array.from(new Set(rows.map((r) => r.user_id)));
      const taskIds = Array.from(new Set(rows.map((r) => r.task_id).filter((t): t is string => !!t)));
      const [profiles, tasks] = await Promise.all([
        userIds.length
          ? supabase.from("profiles").select("id, full_name").in("id", userIds)
          : Promise.resolve({ data: [], error: null }),
        taskIds.length
          ? supabase.from("tasks").select("id, title").eq("company_id", companyId!).in("id", taskIds)
          : Promise.resolve({ data: [], error: null }),
      ]);
      const names = new Map(((profiles.data ?? []) as Array<{ id: string; full_name: string | null }>).map((p) => [p.id, p.full_name]));
      const titles = new Map(((tasks.data ?? []) as Array<{ id: string; title: string }>).map((t) => [t.id, t.title]));
      return rows.map((r) => ({
        ...r,
        employeeName: names.get(r.user_id) ?? null,
        taskTitle: r.task_id ? (titles.get(r.task_id) ?? null) : null,
      }));
    },
  });

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent size="lg">
          <ModalHeader
            icon={Undo2}
            title={tr("Pontos anulados")}
            description={tr("Pontos devolvidos para refazer. Não contam nas horas nem no pagamento. Restaure um ponto anulado por engano.")}
          />
          <ModalBody>
            {q.isLoading ? (
              <p className="text-sm text-muted-foreground">{tr("A carregar…")}</p>
            ) : q.isError ? (
              <p className="text-sm text-destructive">{tr("Não foi possível carregar os pontos anulados.")}</p>
            ) : (q.data ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">{tr("Não há pontos anulados.")}</p>
            ) : (
              <ul className="divide-y divide-border rounded-md border border-border" data-testid="voided-punches">
                {(q.data ?? []).map((r) => (
                  <li key={r.id} className="flex flex-col gap-2 px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 text-sm">
                      <div className="font-medium">
                        {r.employeeName ?? tr("Funcionário")} · {r.taskTitle ?? tr("Sem tarefa")}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {tr("Ponto de")} {formatInTz(r.started_at, timeZone)} · {tr("anulado em")}{" "}
                        {formatInTz(r.voided_at ?? null, timeZone)}
                      </div>
                      {r.void_reason && (
                        <div className="truncate text-xs text-muted-foreground" title={r.void_reason}>
                          {tr("Motivo:")} {r.void_reason}
                        </div>
                      )}
                    </div>
                    <Button size="sm" variant="outline" onClick={() => setRestoreTarget(r)}>
                      <Undo2 className="mr-1 h-4 w-4" /> {tr("Restaurar")}
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            {(q.data ?? []).length === LIMIT && (
              <p className="mt-2 text-xs text-muted-foreground">{tr("A mostrar as 100 anulações mais recentes.")}</p>
            )}
          </ModalBody>
          <ModalFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              {tr("Fechar")}
            </Button>
          </ModalFooter>
        </DialogContent>
      </Dialog>
      <PunchCorrectionDialog
        open={!!restoreTarget}
        onOpenChange={(o) => !o && setRestoreTarget(null)}
        mode="restore"
        entry={restoreTarget}
        timeZone={timeZone}
      />
    </>
  );
}
