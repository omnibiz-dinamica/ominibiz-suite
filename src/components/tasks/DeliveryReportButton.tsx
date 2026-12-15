/**
 * Botão "Relatório de entrega" (15/12/2026). Só aparece quando a tarefa pede
 * relatório (opção na tarefa, ou no cliente — ligada nos clientes Coifa).
 * Mostra o estado: por fazer · rascunho · enviado.
 */
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, ClipboardCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { tr } from "@/i18n";
import { DeliveryReportDialog } from "@/components/tasks/DeliveryReportDialog";

export type DeliveryStatusRow = {
  task_id: string;
  required: boolean;
  status: "rascunho" | "enviado" | null;
  report_number: number | null;
};

/** Estado do relatório de várias tarefas numa só chamada (RPC task_delivery_status). */
export function useDeliveryStatus(taskIds: string[]) {
  const ids = Array.from(new Set(taskIds.filter(Boolean))).sort();
  return useQuery({
    queryKey: ["task-delivery-status", ids.join(",")],
    enabled: ids.length > 0,
    staleTime: 30_000,
    queryFn: async (): Promise<Record<string, DeliveryStatusRow>> => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase.rpc as any)("task_delivery_status", { _task_ids: ids });
      if (error) {
        // SQL ainda não aplicado: o botão simplesmente não aparece.
        if (/task_delivery_status|function .* does not exist|PGRST202/i.test(error.message ?? "")) return {};
        throw error;
      }
      const out: Record<string, DeliveryStatusRow> = {};
      for (const r of (data ?? []) as DeliveryStatusRow[]) out[r.task_id] = r;
      return out;
    },
  });
}

export function DeliveryReportButton({
  taskId,
  companyId,
  clientName,
  employeeName,
  timeZone,
  canFill,
  isManager,
  status,
  className,
}: {
  taskId: string;
  companyId: string;
  clientName: string;
  employeeName: string;
  timeZone: string;
  canFill: boolean;
  isManager: boolean;
  status: DeliveryStatusRow | undefined;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  if (!status?.required && !status?.status) return null;
  const sent = status.status === "enviado";
  const label = sent ? tr("Enviado") : status.status === "rascunho" ? tr("Rascunho") : tr("Por fazer");
  return (
    <>
      <Button
        type="button"
        variant={sent ? "outline" : "secondary"}
        className={cn("h-11 justify-between gap-2", className)}
        onClick={() => setOpen(true)}
        data-testid="delivery-report-button"
      >
        <span className="inline-flex items-center gap-2">
          {sent ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <ClipboardCheck className="h-4 w-4" />}
          {tr("Relatório de entrega")}
        </span>
        <span
          className={cn(
            "rounded-full px-2 py-0.5 text-[11px] font-medium",
            sent
              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300"
              : "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
          )}
        >
          {label}
        </span>
      </Button>
      {open && (
        <DeliveryReportDialog
          open={open}
          onOpenChange={setOpen}
          taskId={taskId}
          companyId={companyId}
          clientName={clientName}
          employeeName={employeeName}
          timeZone={timeZone}
          canFill={canFill}
          isManager={isManager}
        />
      )}
    </>
  );
}
