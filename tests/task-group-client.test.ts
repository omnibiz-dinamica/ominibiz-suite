import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

/**
 * 15/12/2026 — Eduardo trocou o cliente numa tarefa de equipa e o colega (e a
 * tarefa de outro dia) continuavam com o cliente antigo. Agora, ao trocar o
 * cliente, a app pergunta se aplica aos colegas do MESMO dia (nunca à série).
 */
describe("Trocar cliente — colegas da mesma tarefa", () => {
  const form = readFileSync("src/components/tasks/page/task-form.tsx", "utf8");
  const sql = readFileSync("docs/sql/cliente_colegas_20261215_aplicar.sql", "utf8");
  const undo = readFileSync("docs/sql/cliente_colegas_20261215_desfazer.sql", "utf8");
  const fix = readFileSync("docs/sql/cliente_hoje_kfc_20261215_aplicar.sql", "utf8");

  test("o formulário só pergunta quando o cliente mudou e há colegas, e pede confirmação", () => {
    expect(form).toContain('clientId !== (initial.client_id ?? "") && colleagues > 0');
    expect(form).toContain("window.confirm(");
    expect(form).toContain('"task_group_set_client"');
    // falha do RPC não desfaz a gravação da tarefa: só avisa
    expect(form).toContain("Tarefa gravada, mas os colegas não:");
  });

  test("a função só mexe nos colegas do mesmo grupo e do mesmo dia, nunca na série", () => {
    expect(sql).toContain("x.task_group_id = t.task_group_id");
    expect(sql).toContain("x.id <> t.id");
    expect(sql).toContain("COALESCE(x.recurrence_date, (x.scheduled_for AT TIME ZONE 'UTC')::date) = v_day");
    expect(sql).toContain("x.status <> 'cancelado'");
    expect(sql).not.toMatch(/UPDATE public\.task_recurrences/);
  });

  test("só gestão da empresa ou Super Admin; cliente da mesma empresa; recalcula valores", () => {
    expect(sql).toContain("public.is_company_manager(v_uid, t.company_id)");
    expect(sql).toContain("c.company_id = t.company_id");
    expect(sql).toContain("PERFORM public.calculate_time_entry_value(r.id)");
    expect(sql).toContain("PARAR");
    expect(undo).toContain("DROP FUNCTION public.task_group_set_client(uuid,uuid)");
  });

  test("correção de hoje: só as 2 tarefas de 15/12, pendentes e sem ponto", () => {
    expect(fix).toContain("recurrence_date = DATE '2026-12-15'");
    expect(fix).toContain("status = 'pendente'");
    expect(fix).toContain("já há ponto batido");
    expect(fix.match(/'3c68836c-411a-4d15-8da1-f5ec8a000c98'/g)?.length).toBeGreaterThanOrEqual(2);
  });
});
