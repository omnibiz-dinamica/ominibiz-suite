-- =====================================================================
-- OmniBiz · 30/12/2026 — DESFAZER Restaurante · Etapa 5 (Mesas)
-- Repõe restaurant_order_create (Etapa 4) e restaurant_order_set_status
-- (Etapa 2) a partir das cópias e remove mesas, contas e pagamentos.
-- PARA se já houver mesas criadas ou pedidos de mesa (não perde dados).
-- =====================================================================
BEGIN;

DO $g$
DECLARE r record; n int := 0;
BEGIN
  IF to_regclass('public.restaurant_tables') IS NULL THEN
    RAISE EXCEPTION 'PARAR: a Etapa 5 do Restaurante não está aplicada. Nada a desfazer.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.restaurant_tables) OR EXISTS (SELECT 1 FROM public.restaurant_table_sessions)
     OR EXISTS (SELECT 1 FROM public.restaurant_orders WHERE channel = 'mesa') THEN
    RAISE EXCEPTION 'PARAR: já existem mesas, contas ou pedidos de mesa. Desfazer apagaria esses dados. Nada foi alterado.';
  END IF;
  FOR r IN SELECT DISTINCT ON (tag) tag, def FROM public._omnibiz_fn_backup
            WHERE tag IN ('restaurante_etapa5_20261230_create', 'restaurante_etapa5_20261230_status') ORDER BY tag, id DESC LOOP
    EXECUTE r.def; n := n + 1;
  END LOOP;
  IF n <> 2 THEN
    RAISE EXCEPTION 'PARAR: faltam cópias das funções (tag restaurante_etapa5_20261230_*). Nada foi alterado.';
  END IF;
END
$g$;

DROP FUNCTION public.restaurant_table_close(uuid, jsonb);
DROP FUNCTION public.restaurant_table_open(uuid, integer, text);
ALTER TABLE public.restaurant_orders DROP CONSTRAINT restaurant_orders_table_only_mesa;
ALTER TABLE public.restaurant_orders DROP COLUMN table_session_id, DROP COLUMN table_name;
ALTER TABLE public.restaurant_orders DROP CONSTRAINT restaurant_orders_channel_check;
ALTER TABLE public.restaurant_orders ADD CONSTRAINT restaurant_orders_channel_check CHECK (channel IN ('balcao','levar','entrega'));
DROP TABLE public.restaurant_session_payments;
DROP TABLE public.restaurant_table_sessions;
DROP TABLE public.restaurant_tables;
DELETE FROM public._omnibiz_fn_backup WHERE tag LIKE 'restaurante_etapa5_20261230_%';

COMMIT;

SELECT 'desfeito' AS resultado;
