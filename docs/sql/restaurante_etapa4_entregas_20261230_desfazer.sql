-- =====================================================================
-- OmniBiz · 30/12/2026 — DESFAZER Restaurante · Etapa 4 (Zonas e Entregadores)
-- Repõe restaurant_order_create da Etapa 2 (cópia guardada) e remove zonas,
-- entregadores e as colunas novas dos pedidos.
-- PARA se já houver zonas, entregadores ou pedidos que os usem (não perde dados).
-- =====================================================================
BEGIN;

DO $g$
DECLARE v_def text;
BEGIN
  IF to_regclass('public.restaurant_delivery_zones') IS NULL THEN
    RAISE EXCEPTION 'PARAR: a Etapa 4 do Restaurante não está aplicada. Nada a desfazer.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.restaurant_delivery_zones) OR EXISTS (SELECT 1 FROM public.restaurant_couriers)
     OR EXISTS (SELECT 1 FROM public.restaurant_orders WHERE zone_name IS NOT NULL OR courier_name IS NOT NULL OR delivery_postal_code IS NOT NULL)
     OR EXISTS (SELECT 1 FROM public.restaurant_order_events WHERE kind = 'entregador') THEN
    RAISE EXCEPTION 'PARAR: já existem zonas, entregadores ou pedidos que os usam. Desfazer apagaria esses dados. Nada foi alterado.';
  END IF;
  SELECT def INTO v_def FROM public._omnibiz_fn_backup WHERE tag = 'restaurante_etapa4_20261230_create' ORDER BY id DESC LIMIT 1;
  IF v_def IS NULL THEN
    RAISE EXCEPTION 'PARAR: não encontrei a cópia da função (tag restaurante_etapa4_20261230_create). Nada foi alterado.';
  END IF;
  EXECUTE v_def;
END
$g$;

DROP FUNCTION public.restaurant_order_assign_courier(uuid, uuid);
DROP TRIGGER trg_restaurant_orders_delivery_times ON public.restaurant_orders;
DROP FUNCTION public.restaurant_orders_delivery_times();
ALTER TABLE public.restaurant_order_events DROP CONSTRAINT restaurant_order_events_kind_check;
ALTER TABLE public.restaurant_order_events ADD CONSTRAINT restaurant_order_events_kind_check
  CHECK (kind IN ('criado','estado','pago','cancelado'));
ALTER TABLE public.restaurant_orders
  DROP COLUMN zone_id, DROP COLUMN zone_name, DROP COLUMN delivery_postal_code,
  DROP COLUMN courier_id, DROP COLUMN courier_name, DROP COLUMN dispatched_at, DROP COLUMN delivered_at;
DROP TABLE public.restaurant_couriers;
DROP TABLE public.restaurant_delivery_zones;
DELETE FROM public._omnibiz_fn_backup WHERE tag = 'restaurante_etapa4_20261230_create';

COMMIT;

SELECT 'desfeito' AS resultado;
