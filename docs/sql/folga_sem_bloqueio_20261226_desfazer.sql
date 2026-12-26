-- =====================================================================
-- OmniBiz · 26/12/2026 — DESFAZER "FOLGA REMUNERADA sem bloqueio"
-- Repõe tasks_sweep_absent e punch_employee_manual_start exatamente como
-- estavam (cópias guardadas em _omnibiz_fn_backup). Nenhum dado é alterado.
-- =====================================================================
DO $p$
DECLARE
  r record; c int;
BEGIN
  SELECT count(*) INTO c FROM public._omnibiz_fn_backup WHERE tag LIKE 'folga_sem_bloqueio_20261226%';
  IF c <> 2 THEN
    RAISE EXCEPTION 'PARAR: esperava 2 cópias guardadas, encontrei %. Nada foi alterado.', c;
  END IF;
  FOR r IN SELECT def, def_md5 FROM public._omnibiz_fn_backup WHERE tag LIKE 'folga_sem_bloqueio_20261226%' LOOP
    IF md5(r.def) <> r.def_md5 THEN
      RAISE EXCEPTION 'PARAR: cópia de segurança corrompida. Nada foi alterado.';
    END IF;
    EXECUTE r.def;
  END LOOP;
  DELETE FROM public._omnibiz_fn_backup WHERE tag LIKE 'folga_sem_bloqueio_20261226%';
END
$p$;

SELECT
  position('folga remunerada' IN pg_get_functiondef('public.tasks_sweep_absent(uuid)'::regprocedure)) = 0 AS varredura_reposta,
  position('folga remunerada' IN pg_get_functiondef('public.punch_employee_manual_start(uuid,timestamptz)'::regprocedure)) = 0 AS entrada_manual_reposta;
