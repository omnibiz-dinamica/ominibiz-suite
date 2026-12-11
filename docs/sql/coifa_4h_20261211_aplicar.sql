-- =====================================================================
-- OmniBiz · 11/12/2026 — Conferência: cliente Coifa com 4 h ou mais fica OK
-- Pedido do Marco (V-clean): "nas coifas, trabalho que tenha 4 horas está
-- automaticamente ok... só preciso validar se tiver menos de 4 horas".
--
-- Regra nova em timesheet_reconciliation_rows (só o cálculo da lista):
--   tarefa de cliente cujo nome contém "Coifa", com ponto fechado, sem decisão
--   do gestor e com 4 h (240 min) ou mais de tempo efetivo → status 'ok'
--   (conta o real, não pede Validar). Menos de 4 h continua "Por conferir".
--   Decisões já tomadas (Validado / Ignorado) não mudam. Ponto aberto continua
--   "Ponto aberto". Clientes "Folga remunerada" já não entram na conferência.
--
-- Nenhum dado é alterado. Guarda cópia da função em _omnibiz_fn_backup.
-- Desfazer: coifa_4h_20261211_desfazer.sql
-- Um único bloco DO (o editor SQL do Lovable falha com dois).
-- =====================================================================
DO $p$
DECLARE
  fn constant text := 'public.timesheet_reconciliation_rows(uuid,uuid,date,date)';
  d text;
  n text;
  c int;
BEGIN
  IF to_regclass('public._omnibiz_fn_backup') IS NULL THEN
    RAISE EXCEPTION 'PARAR: falta a tabela _omnibiz_fn_backup. Nada foi alterado.';
  END IF;
  IF EXISTS (SELECT 1 FROM public._omnibiz_fn_backup WHERE tag = 'coifa_4h_20261211') THEN
    RAISE EXCEPTION 'PARAR: este script já foi aplicado. Nada foi alterado.';
  END IF;

  d := pg_get_functiondef(fn::regprocedure);
  -- Versão lida no banco publicado em 11/12/2026 (9187 caracteres).
  IF md5(d) <> 'b5a91e81cd271b6168681dcc99760f12' THEN
    RAISE EXCEPTION 'PARAR: a função mudou desde 11/12/2026 (md5 %). Nada foi alterado.', md5(d);
  END IF;
  SELECT count(*) INTO c FROM regexp_matches(d, 'WHEN x\.any_open THEN ''aberto''', 'g');
  IF c <> 1 THEN
    RAISE EXCEPTION 'PARAR: ponto de troca encontrado % vezes (esperado 1). Nada foi alterado.', c;
  END IF;

  INSERT INTO public._omnibiz_fn_backup (tag, fn, def, def_md5)
  VALUES ('coifa_4h_20261211', fn, d, md5(d));

  n := regexp_replace(d,
    'WHEN x\.any_open THEN ''aberto''',
$r$WHEN x.any_open THEN 'aberto'
        -- 11/12/2026 (Marco, V-clean): cliente Coifa com 4 h ou mais fica ok sem validar
        WHEN x.n > 0 AND x.decision IS NULL AND COALESCE(x.client_name, '') ILIKE '%coifa%'
             AND x.real_min >= 240 THEN 'ok'$r$);

  IF n = d OR position('x.real_min >= 240' IN n) = 0 THEN
    RAISE EXCEPTION 'PARAR: a troca falhou. Nada foi alterado.';
  END IF;
  EXECUTE n;
END
$p$;

-- Verificação (só leitura)
SELECT position('x.real_min >= 240' IN pg_get_functiondef('public.timesheet_reconciliation_rows(uuid,uuid,date,date)'::regprocedure)) > 0 AS regra_coifa_ativa,
       (SELECT count(*) FROM public._omnibiz_fn_backup WHERE tag = 'coifa_4h_20261211') AS copia_guardada;
