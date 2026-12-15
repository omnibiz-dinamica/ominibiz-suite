import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  buildGallery,
  filterGallery,
  galleryCounts,
  groupGalleryByClient,
  monthRange,
  taskDay,
  thumbnailPaths,
  type GalleryTask,
} from "../src/lib/tasks/delivery-gallery";
import type { DeliveryReport } from "../src/lib/tasks/delivery-report";

const kfc = { id: "c-kfc", name: "KFC Marie-Prob", delivery_report_required: true };
const coifa = { id: "c-coifa", name: "Coifa CM", delivery_report_required: true };
const office = { id: "c-office", name: "Escritório", delivery_report_required: false };

const task = (p: Partial<GalleryTask> & { id: string }): GalleryTask => ({
  title: null,
  status: "concluido",
  scheduled_for: "2026-12-15T22:00:00Z",
  recurrence_date: null,
  completed_at: null,
  assigned_to: null,
  task_group_id: null,
  client_id: kfc.id,
  client: kfc,
  ...p,
});

const report = (taskId: string, status: "enviado" | "rascunho", extra: Partial<DeliveryReport> = {}): DeliveryReport => ({
  id: `r-${taskId}`,
  company_id: "co",
  task_id: taskId,
  status,
  report_number: status === "enviado" ? 7 : null,
  before_paths: ["co/t/b1.jpg", "co/t/b2.jpg", "co/t/b3.jpg"],
  after_paths: ["co/t/a1.jpg"],
  answers: {},
  notes: null,
  supervisor_name: "Jan",
  signature_path: null,
  pdf_path: null,
  language: "nl-BE",
  submitted_at: null,
  submitted_by: null,
  created_by: null,
  updated_at: "2026-12-15T23:00:00Z",
  ...extra,
});

const DEC = monthRange(2026, 12);

describe("Relatórios de entrega — galeria por cliente", () => {
  test("monthRange e dia da tarefa (recurrence_date manda; senão data UTC)", () => {
    expect(monthRange(2026, 2)).toEqual({ from: "2026-02-01", to: "2026-02-28" });
    expect(DEC).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(taskDay({ recurrence_date: "2026-12-14", scheduled_for: "2026-12-15T01:00:00Z" })).toBe("2026-12-14");
    expect(taskDay({ recurrence_date: null, scheduled_for: "2026-12-15T23:30:00Z" })).toBe("2026-12-15");
  });

  test("equipa: um cartão por relatório, com os colegas; sem 'por fazer' se alguém enviou", () => {
    const tasks = [
      task({ id: "t1", assigned_to: "edu", task_group_id: "g1" }),
      task({ id: "t2", assigned_to: "jean", task_group_id: "g1" }),
    ];
    const out = buildGallery({ tasks, reports: [report("t1", "enviado")], ...DEC });
    expect(out).toHaveLength(1);
    expect(out[0].state).toBe("enviado");
    expect(out[0].employeeId).toBe("edu");
    expect(out[0].colleagueIds).toEqual(["jean"]);
    expect(out[0].clientName).toBe("KFC Marie-Prob");
  });

  test("por fazer: concluída, exige relatório e ninguém enviou — uma vez por equipa", () => {
    const tasks = [
      task({ id: "t1", assigned_to: "edu", task_group_id: "g1" }),
      task({ id: "t2", assigned_to: "jean", task_group_id: "g1" }),
    ];
    const out = buildGallery({ tasks, reports: [], ...DEC });
    expect(out).toHaveLength(1);
    expect(out[0].state).toBe("por_fazer");
    expect(out[0].colleagueIds.sort()).toEqual(["edu", "jean"]);
  });

  test("não entra em 'por fazer': pendente, cancelada, cliente sem relatório, tarefa que desliga, fora do mês", () => {
    const tasks = [
      task({ id: "p", status: "pendente" }),
      task({ id: "c", status: "cancelado" }),
      task({ id: "o", client_id: office.id, client: office }),
      task({ id: "off", delivery_report_required: false }),
      task({ id: "nov", recurrence_date: "2026-11-30" }),
    ];
    expect(buildGallery({ tasks, reports: [], ...DEC })).toEqual([]);
  });

  test("tarefa que liga o relatório num cliente sem relatório conta como 'por fazer'", () => {
    const out = buildGallery({
      tasks: [task({ id: "x", client_id: office.id, client: office, delivery_report_required: true })],
      reports: [],
      ...DEC,
    });
    expect(out.map((e) => e.state)).toEqual(["por_fazer"]);
  });

  test("rascunho aparece como rascunho e não duplica com 'por fazer'", () => {
    const tasks = [
      task({ id: "t1", assigned_to: "edu", task_group_id: "g1" }),
      task({ id: "t2", assigned_to: "jean", task_group_id: "g1" }),
    ];
    const out = buildGallery({ tasks, reports: [report("t2", "rascunho")], ...DEC });
    expect(out.map((e) => e.state)).toEqual(["rascunho"]);
  });

  test("mesmo grupo em dias diferentes são equipas diferentes", () => {
    const tasks = [
      task({ id: "a", task_group_id: "g", recurrence_date: "2026-12-14", assigned_to: "edu" }),
      task({ id: "b", task_group_id: "g", recurrence_date: "2026-12-15", assigned_to: "edu" }),
    ];
    const out = buildGallery({ tasks, reports: [report("a", "enviado")], ...DEC });
    expect(out.map((e) => `${e.day}:${e.state}`).sort()).toEqual(["2026-12-14:enviado", "2026-12-15:por_fazer"]);
  });

  test("filtros, contagens e agrupamento por cliente (A→Z, mais recente primeiro)", () => {
    const tasks = [
      task({ id: "k1", assigned_to: "edu", recurrence_date: "2026-12-10" }),
      task({ id: "k2", assigned_to: "jean", recurrence_date: "2026-12-12" }),
      task({ id: "c1", assigned_to: "edu", client_id: coifa.id, client: coifa, recurrence_date: "2026-12-11" }),
    ];
    const all = buildGallery({ tasks, reports: [report("k1", "enviado"), report("c1", "enviado")], ...DEC });
    const groups = groupGalleryByClient(all);
    expect(groups.map((g) => g.clientName)).toEqual(["Coifa CM", "KFC Marie-Prob"]);
    expect(groups[1].entries.map((e) => e.day)).toEqual(["2026-12-12", "2026-12-10"]);
    expect(galleryCounts(all)).toEqual({ enviado: 2, rascunho: 0, por_fazer: 1 });
    expect(filterGallery(all, { employeeId: "jean" }).map((e) => e.state)).toEqual(["por_fazer"]);
    expect(filterGallery(all, { clientId: coifa.id })).toHaveLength(1);
    expect(filterGallery(all, { state: "enviado" })).toHaveLength(2);
  });

  test("miniaturas: no máximo 2 antes e 2 depois", () => {
    expect(thumbnailPaths(report("t", "enviado"))).toEqual({
      before: ["co/t/b1.jpg", "co/t/b2.jpg"],
      after: ["co/t/a1.jpg"],
    });
    expect(thumbnailPaths(null)).toEqual({ before: [], after: [] });
  });

  test("menu, módulo e acesso: só gestão, módulo Tarefas", () => {
    const nav = readFileSync(new URL("../src/lib/navigation.ts", import.meta.url), "utf8");
    expect(nav).toContain('{ to: "/app/relatorios-entrega", label: "Relatórios de entrega", icon: Camera, module: "tasks" }');
    const locale = readFileSync(new URL("../src/lib/locale.ts", import.meta.url), "utf8");
    expect(locale).toContain('{ prefix: "/app/relatorios-entrega", module: "tasks" }');
    const page = readFileSync(new URL("../src/routes/app.relatorios-entrega.tsx", import.meta.url), "utf8");
    expect(page).toContain('<RoleGuard allow={["manager", "owner", "super_admin"]}>');
    expect(page).toContain("canFill={false}");
  });
});
