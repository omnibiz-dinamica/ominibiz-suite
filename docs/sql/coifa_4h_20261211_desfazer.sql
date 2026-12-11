-- =====================================================================
-- OmniBiz · 11/12/2026 — DESFAZ coifa_4h_20261211_aplicar.sql
-- Repõe timesheet_reconciliation_rows exatamente como estava (cópia guardada).
-- Nenhum dado é alterado. Um único bloco DO.
-- =====================================================================
DO $p$
DECLARE
  fn constant text := 'public.timesheet_reconciliation_rows(uuid,uuid,date,date)';
  b record;
BEGIN
  SELECT def, def_md5 INTO b FROM public._omnibiz_fn_backup WHERE tag = 'coifa_4h_20261211' LIMIT 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'PARAR: não há cópia coifa_4h_20261211 (script não aplicado). Nada foi alterado.';
  END IF;
  IF position('x.real_min >= 240' IN pg_get_functiondef(fn::regprocedure)) = 0 THEN
    RAISE EXCEPTION 'PARAR: a regra Coifa 4 h não está na função atual. Nada foi alterado.';
  END IF;
  IF md5(b.def) <> b.def_md5 THEN
    RAISE EXCEPTION 'PARAR: cópia guardada corrompida. Nada foi alterado.';
  END IF;
  EXECUTE b.def;
  IF md5(pg_get_functiondef(fn::regprocedure)) <> b.def_md5 THEN
    RAISE EXCEPTION 'PARAR: a função reposta não ficou igual à cópia. Nada foi alterado.';
  END IF;
  DELETE FROM public._omnibiz_fn_backup WHERE tag = 'coifa_4h_20261211';
END
$p$;

SELECT md5(pg_get_functiondef('public.timesheet_reconciliation_rows(uuid,uuid,date,date)'::regprocedure)) = 'b5a91e81cd271b6168681dcc99760f12' AS funcao_original_reposta;
