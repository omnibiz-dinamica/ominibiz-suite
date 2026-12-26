-- =====================================================================
-- OmniBiz · 26/12/2026 — FOLGA REMUNERADA sem bloqueio
-- Pedido do Eduardo: quando o funcionário se esquece de bater o ponto da
-- tarefa de FOLGA REMUNERADA e só se lembra no dia seguinte, o sistema não
-- pode pedir autorização ao gestor.
--
-- O que muda (só para tarefas cujo cliente se chama "FOLGA REMUNERADA"):
--  1) tasks_sweep_absent deixa de as passar a 'ausente' 24 h depois.
--  2) punch_employee_manual_start (bater entrada manual) passa a aceitar
--     uma folga que já esteja 'ausente' (as antigas, de antes desta mudança).
-- O início normal (punch_start_v2) já aceitava 'ausente'; não muda.
-- Todas as outras tarefas continuam exatamente como estão.
--
-- Nenhum dado é alterado: as 16 folgas que já estão 'ausente' ficam assim,
-- mas o ecrã do ponto passa a mostrar "Iniciar" para elas.
-- Guarda cópia das duas funções em _omnibiz_fn_backup.
-- Desfazer: folga_sem_bloqueio_20261226_desfazer.sql
-- Um único bloco DO (o editor SQL do Lovable falha com dois).
-- =====================================================================
DO $p$
DECLARE
  fn_sweep  constant text := 'public.tasks_sweep_absent(uuid)';
  fn_manual constant text := 'public.punch_employee_manual_start(uuid,timestamptz)';
  d1 text; d2 text; n1 text; n2 text; c int;
BEGIN
  IF to_regclass('public._omnibiz_fn_backup') IS NULL THEN
    RAISE EXCEPTION 'PARAR: falta a tabela _omnibiz_fn_backup. Nada foi alterado.';
  END IF;
  IF EXISTS (SELECT 1 FROM public._omnibiz_fn_backup WHERE tag LIKE 'folga_sem_bloqueio_20261226%') THEN
    RAISE EXCEPTION 'PARAR: este script já foi aplicado. Nada foi alterado.';
  END IF;

  d1 := pg_get_functiondef(fn_sweep::regprocedure);
  d2 := pg_get_functiondef(fn_manual::regprocedure);
  -- Versões lidas no banco em 26/12/2026.
  IF md5(d1) <> '1ffd57183f72a9dd34355867b65669f8' THEN
    RAISE EXCEPTION 'PARAR: tasks_sweep_absent mudou desde 26/12/2026 (md5 %). Nada foi alterado.', md5(d1);
  END IF;
  IF md5(d2) <> '9dace274d67ce2418c9cc2567a0ac67a' THEN
    RAISE EXCEPTION 'PARAR: punch_employee_manual_start mudou desde 26/12/2026 (md5 %). Nada foi alterado.', md5(d2);
  END IF;

  SELECT count(*) INTO c FROM regexp_matches(d1, 'AND NOT public\.task_timing_is_manual\(t\.client_id\)', 'g');
  IF c <> 1 THEN
    RAISE EXCEPTION 'PARAR: ponto de troca em tasks_sweep_absent encontrado % vezes (esperado 1). Nada foi alterado.', c;
  END IF;
  SELECT count(*) INTO c FROM regexp_matches(d2, 'IF v_task\.status NOT IN \(''pendente'', ''autorizado'', ''em_andamento''\) THEN', 'g');
  IF c <> 1 THEN
    RAISE EXCEPTION 'PARAR: ponto de troca em punch_employee_manual_start encontrado % vezes (esperado 1). Nada foi alterado.', c;
  END IF;

  INSERT INTO public._omnibiz_fn_backup (tag, fn, def, def_md5) VALUES
    ('folga_sem_bloqueio_20261226_sweep', fn_sweep, d1, md5(d1)),
    ('folga_sem_bloqueio_20261226_manual', fn_manual, d2, md5(d2));

  n1 := regexp_replace(d1,
    'AND NOT public\.task_timing_is_manual\(t\.client_id\)',
$r$AND NOT public.task_timing_is_manual(t.client_id)
        -- 26/12/2026: FOLGA REMUNERADA nunca passa a ausente (sem bloqueio)
        AND NOT EXISTS (
          SELECT 1 FROM public.clients cli_fr
           WHERE cli_fr.id = t.client_id
             AND lower(btrim(COALESCE(cli_fr.name, ''))) = 'folga remunerada'
        )$r$);

  n2 := regexp_replace(d2,
    'IF v_task\.status NOT IN \(''pendente'', ''autorizado'', ''em_andamento''\) THEN',
$r$IF v_task.status NOT IN ('pendente', 'autorizado', 'em_andamento')
     -- 26/12/2026: FOLGA REMUNERADA 'ausente' pode ser iniciada sem autorização
     AND NOT (
       v_task.status = 'ausente'
       AND EXISTS (
         SELECT 1 FROM public.clients cli_fr
          WHERE cli_fr.id = v_task.client_id
            AND lower(btrim(COALESCE(cli_fr.name, ''))) = 'folga remunerada'
       )
     ) THEN$r$);

  IF n1 = d1 OR position('cli_fr.name' IN n1) = 0 THEN
    RAISE EXCEPTION 'PARAR: a troca em tasks_sweep_absent falhou. Nada foi alterado.';
  END IF;
  IF n2 = d2 OR position('cli_fr.name' IN n2) = 0 THEN
    RAISE EXCEPTION 'PARAR: a troca em punch_employee_manual_start falhou. Nada foi alterado.';
  END IF;
  EXECUTE n1;
  EXECUTE n2;
END
$p$;

-- Verificação (só leitura)
SELECT
  position('folga remunerada' IN pg_get_functiondef('public.tasks_sweep_absent(uuid)'::regprocedure)) > 0 AS varredura_ignora_folga,
  position('folga remunerada' IN pg_get_functiondef('public.punch_employee_manual_start(uuid,timestamptz)'::regprocedure)) > 0 AS entrada_manual_aceita_folga,
  (SELECT count(*) FROM public._omnibiz_fn_backup WHERE tag LIKE 'folga_sem_bloqueio_20261226%') AS copias_guardadas;
