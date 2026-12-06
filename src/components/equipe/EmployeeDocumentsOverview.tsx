/**
 * OmniBiz · 06/12/2026 — SUP-2026-000354: separador "Documentos" na lista de Usuários.
 * Lógica em src/lib/employee-documents-overview.ts. Só leitura.
 */
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FileSpreadsheet, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { exportToExcel } from "@/lib/exports";
import {
  buildDocumentsOverview,
  DOC_FILTER_TYPES,
  STATE_LABEL,
  type DocFilterState,
  type DocFilterType,
  type OverviewDoc,
  type OverviewPerson,
  type OverviewRow,
} from "@/lib/employee-documents-overview";

const fmt = (d: string | null | undefined) =>
  d ? d.slice(0, 10).split("-").reverse().join("/") : "—";

const BADGE: Record<string, string> = {
  valido: "bg-emerald-100 text-emerald-800",
  a_caducar: "bg-amber-100 text-amber-900",
  caducado: "bg-red-100 text-red-800",
  sem_validade: "bg-muted text-muted-foreground",
  substituido: "bg-muted text-muted-foreground",
  cancelado: "bg-muted text-muted-foreground line-through",
  sem_documento: "bg-red-50 text-red-700",
};

export function EmployeeDocumentsOverview({
  companyId,
  companyName,
  people,
  onOpen,
}: {
  companyId: string;
  companyName?: string | null;
  /** Já filtrados pela pesquisa, cargo e lista ativa/inativa da página. */
  people: OverviewPerson[];
  onOpen: (profileId: string) => void;
}) {
  const [type, setType] = useState<DocFilterType>("all");
  const [state, setState] = useState<DocFilterState>("all");
  const [includeHistory, setIncludeHistory] = useState(false);

  const docsQ = useQuery({
    queryKey: ["employee-documents-overview", companyId],
    queryFn: async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase as any)
        .from("employee_documents")
        .select(
          "id, profile_id, doc_type, doc_label, number, valid_from, valid_until, status, cancel_reason",
        )
        .eq("company_id", companyId);
      if (error) throw new Error(error.message);
      return (data ?? []) as OverviewDoc[];
    },
  });

  const rows = useMemo(
    () => buildDocumentsOverview(people, docsQ.data ?? [], { type, state, includeHistory }),
    [people, docsQ.data, type, state, includeHistory],
  );

  const exportExcel = () => {
    const typeLabel = DOC_FILTER_TYPES.find((t) => t.v === type)?.l ?? "Documentos";
    exportToExcel<OverviewRow>(
      rows,
      [
        { header: "Nome", accessor: (r) => r.name },
        { header: "Documento", accessor: (r) => r.label },
        { header: "Número", accessor: (r) => r.doc?.number ?? "" },
        { header: "Início", accessor: (r) => fmt(r.doc?.valid_from) },
        { header: "Validade", accessor: (r) => fmt(r.doc?.valid_until) },
        {
          header: "Estado",
          accessor: (r) => (r.state === "sem_documento" ? "Sem documento" : STATE_LABEL[r.state]),
        },
      ],
      {
        fileName: `documentos-${typeLabel.toLowerCase().replace(/[^a-z0-9]+/gi, "-")}-${new Date().toISOString().slice(0, 10)}`,
        title: `Documentos dos colaboradores — ${typeLabel}`,
        companyName: companyName ?? null,
      },
    );
  };

  return (
    <div className="mt-4 space-y-3" data-testid="employee-documents-overview">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_auto]">
        <div>
          <Label className="text-xs">Documento</Label>
          <Select value={type} onValueChange={(v) => setType(v as DocFilterType)}>
            <SelectTrigger aria-label="Tipo de documento">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DOC_FILTER_TYPES.map((t) => (
                <SelectItem key={t.v} value={t.v}>
                  {t.l}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label className="text-xs">Estado</Label>
          <Select value={state} onValueChange={(v) => setState(v as DocFilterState)}>
            <SelectTrigger aria-label="Estado do documento">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="valid">Válidos</SelectItem>
              <SelectItem value="expiring">A caducar (≤ 30 dias)</SelectItem>
              <SelectItem value="expired">Caducados</SelectItem>
              <SelectItem value="missing" disabled={type === "all"}>
                Sem este documento
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-end gap-2 pb-2">
          <Switch id="docs-history" checked={includeHistory} onCheckedChange={setIncludeHistory} />
          <Label htmlFor="docs-history" className="text-xs">
            Incluir substituídos e cancelados
          </Label>
        </div>
        <div className="flex items-end">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={exportExcel}
            disabled={rows.length === 0}
          >
            <FileSpreadsheet className="h-4 w-4" /> Excel ({rows.length})
          </Button>
        </div>
      </div>

      {docsQ.isLoading ? (
        <p className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> A carregar documentos…
        </p>
      ) : docsQ.isError ? (
        <p className="py-6 text-sm text-destructive">
          Não foi possível carregar os documentos ({(docsQ.error as Error).message}).
        </p>
      ) : rows.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          Nenhum documento com estes filtros.
        </p>
      ) : (
        <div className="max-h-[60vh] overflow-auto rounded-lg border border-border">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="sticky top-0 bg-muted text-left text-xs">
              <tr>
                <th className="px-3 py-2">Nome</th>
                <th className="px-3 py-2">Documento</th>
                <th className="px-3 py-2">Número</th>
                <th className="px-3 py-2">Início</th>
                <th className="px-3 py-2">Validade</th>
                <th className="px-3 py-2">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => (
                <tr key={r.key} data-testid="documents-overview-row">
                  <td className="px-3 py-2">
                    <button
                      type="button"
                      className="text-left font-medium hover:underline"
                      onClick={() => onOpen(r.profileId)}
                    >
                      {r.name}
                    </button>
                  </td>
                  <td className="px-3 py-2">{r.label}</td>
                  <td className="px-3 py-2 tabular-nums">{r.doc?.number ?? "—"}</td>
                  <td className="px-3 py-2 tabular-nums">{fmt(r.doc?.valid_from)}</td>
                  <td className="px-3 py-2 tabular-nums">{fmt(r.doc?.valid_until)}</td>
                  <td className="px-3 py-2">
                    <Badge variant="secondary" className={BADGE[r.state]}>
                      {r.state === "sem_documento" ? "Sem documento" : STATE_LABEL[r.state]}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
