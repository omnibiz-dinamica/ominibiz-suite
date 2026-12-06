/**
 * OmniBiz · 06/12/2026 — SUP-2026-000351: "Soma de férias" por colaborador.
 * Mesmo formato do Excel da Sara: Soma férias do ano e, por mês, Nº dias + datas.
 * Lógica em src/lib/vacation-summary.ts (só pedidos aprovados).
 */
import { useMemo, useState } from "react";
import { FileSpreadsheet, Sigma } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { exportToExcel, type ExportColumn } from "@/lib/exports";
import {
  buildVacationYearSummary,
  MONTH_NAMES,
  vacationYears,
  type VacationPeriod,
  type VacationYearRow,
} from "@/lib/vacation-summary";
import { tr } from "@/i18n";

export function VacationYearSummary({
  periods,
  nameOf,
  userIds,
  companyName,
}: {
  periods: VacationPeriod[];
  nameOf: (id: string) => string;
  /** Colaboradores da empresa, para mostrar também quem tem 0 dias. */
  userIds: string[];
  companyName?: string | null;
}) {
  const years = useMemo(() => vacationYears(periods), [periods]);
  const [year, setYear] = useState<number>(new Date().getFullYear());
  const [businessOnly, setBusinessOnly] = useState(true);
  const [onlyWithVacation, setOnlyWithVacation] = useState(false);
  const [search, setSearch] = useState("");

  const rows = useMemo(() => {
    const all = buildVacationYearSummary(periods, year, businessOnly, userIds);
    const q = search.trim().toLocaleLowerCase("pt-PT");
    return all
      .filter((r) => !onlyWithVacation || r.total > 0)
      .filter((r) => !q || nameOf(r.user_id).toLocaleLowerCase("pt-PT").includes(q))
      .sort((a, b) => nameOf(a.user_id).localeCompare(nameOf(b.user_id), "pt-PT"));
  }, [periods, year, businessOnly, userIds, onlyWithVacation, search, nameOf]);

  const unit = businessOnly ? tr("dias úteis") : tr("dias");

  const exportExcel = () => {
    const columns: ExportColumn<VacationYearRow>[] = [
      { header: tr("Nome"), accessor: (r) => nameOf(r.user_id) },
      { header: `${tr("Soma férias")} (${unit})`, accessor: (r) => r.total },
      { header: tr("Gozados"), accessor: (r) => r.taken },
      { header: tr("Por gozar"), accessor: (r) => r.planned },
      ...MONTH_NAMES.flatMap((m, i) => [
        {
          header: `${tr(m)} · ${tr("Nº dias")}`,
          accessor: (r: VacationYearRow) => r.months[i].days || "",
        },
        {
          header: `${tr(m)} · ${tr("datas")}`,
          accessor: (r: VacationYearRow) => r.months[i].ranges.join("; "),
        },
      ]),
    ];
    exportToExcel(rows, columns, {
      fileName: `soma-ferias-${year}`,
      title: `${tr("Soma de férias")} ${year} (${unit})`,
      companyName: companyName ?? null,
    });
  };

  return (
    <section
      className="order-35 rounded-2xl border border-border bg-card p-5"
      data-testid="vacation-year-summary"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold">
          <Sigma className="h-4 w-4" /> {tr("Soma de férias por colaborador")}
        </h2>
        <Button size="sm" variant="outline" onClick={exportExcel} disabled={rows.length === 0}>
          <FileSpreadsheet className="h-4 w-4" /> {tr("Excel")}
        </Button>
      </div>
      <div className="mb-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <Label className="text-xs">{tr("Ano")}</Label>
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
        </div>
        <div>
          <Label className="text-xs">{tr("Colaborador")}</Label>
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tr("Pesquisar nome…")}
          />
        </div>
        <div className="flex items-end gap-2">
          <Switch id="sum-biz" checked={businessOnly} onCheckedChange={setBusinessOnly} />
          <Label htmlFor="sum-biz" className="text-xs">
            {tr("Contar apenas dias úteis (seg. a sex.)")}
          </Label>
        </div>
        <div className="flex items-end gap-2">
          <Switch id="sum-only" checked={onlyWithVacation} onCheckedChange={setOnlyWithVacation} />
          <Label htmlFor="sum-only" className="text-xs">
            {tr("Só quem tem férias no ano")}
          </Label>
        </div>
      </div>
      <p className="mb-3 text-xs text-muted-foreground">
        {tr(
          "Só férias aprovadas. Um período que passa de um mês (ou ano) para o seguinte é repartido pelos dias de cada mês. Os feriados ainda não são descontados.",
        )}
      </p>
      {rows.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          {tr("Sem férias aprovadas neste ano.")}
        </p>
      ) : (
        <div className="max-h-[60vh] overflow-auto rounded-lg border border-border">
          <table className="min-w-max border-collapse text-xs">
            <thead className="sticky top-0 z-10 bg-muted">
              <tr>
                <th
                  rowSpan={2}
                  className="sticky left-0 z-20 border-b border-r border-border bg-muted px-3 py-2 text-left"
                >
                  {tr("Nome")}
                </th>
                <th rowSpan={2} className="border-b border-r border-border px-2 py-2">
                  {tr("Soma férias")}
                  <div className="font-normal text-muted-foreground">({unit})</div>
                </th>
                <th rowSpan={2} className="border-b border-border px-2 py-2">
                  {tr("Gozados")}
                </th>
                <th rowSpan={2} className="border-b border-r border-border px-2 py-2">
                  {tr("Por gozar")}
                </th>
                {MONTH_NAMES.map((m) => (
                  <th key={m} colSpan={2} className="border-b border-r border-border px-2 py-1">
                    {tr(m)}
                  </th>
                ))}
              </tr>
              <tr>
                {MONTH_NAMES.map((m) => [
                  <th key={`${m}-n`} className="border-b border-border px-2 py-1 font-normal">
                    {tr("Nº dias")}
                  </th>,
                  <th
                    key={`${m}-d`}
                    className="border-b border-r border-border px-2 py-1 font-normal"
                  >
                    {tr("datas")}
                  </th>,
                ])}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr
                  key={r.user_id}
                  className="odd:bg-background even:bg-muted/30"
                  data-testid="vacation-summary-row"
                >
                  <td className="sticky left-0 z-10 whitespace-nowrap border-r border-border bg-inherit px-3 py-1.5 font-medium">
                    {nameOf(r.user_id)}
                  </td>
                  <td className="border-r border-border px-2 py-1.5 text-center font-semibold tabular-nums">
                    {r.total}
                  </td>
                  <td className="px-2 py-1.5 text-center tabular-nums">{r.taken}</td>
                  <td className="border-r border-border px-2 py-1.5 text-center tabular-nums">
                    {r.planned}
                  </td>
                  {r.months.map((cell, i) => [
                    <td key={`${i}-n`} className="px-2 py-1.5 text-center tabular-nums">
                      {cell.days || ""}
                    </td>,
                    <td
                      key={`${i}-d`}
                      className="whitespace-nowrap border-r border-border px-2 py-1.5"
                    >
                      {cell.ranges.join("; ")}
                    </td>,
                  ])}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
