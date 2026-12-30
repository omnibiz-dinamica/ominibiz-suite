-- =====================================================================
-- OmniBiz · 30/12/2026 — DESFAZER Restaurante · Etapa 2 (PDV e Pedidos)
-- Remove tabelas e funções restaurant_order*. PARA se já houver pedidos
-- (para não perder vendas). O Menu (Etapa 1) não é tocado.
-- =====================================================================
BEGIN;

DO $g$
BEGIN
  IF to_regclass('public.restaurant_orders') IS NULL THEN
    RAISE EXCEPTION 'PARAR: a Etapa 2 do Restaurante não está aplicada. Nada a desfazer.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.restaurant_orders) THEN
    RAISE EXCEPTION 'PARAR: já existem pedidos registados. Desfazer apagaria vendas. Nada foi alterado.';
  END IF;
END
$g$;

DROP FUNCTION public.restaurant_order_cancel(uuid, text);
DROP FUNCTION public.restaurant_order_pay(uuid, jsonb);
DROP FUNCTION public.restaurant_order_set_status(uuid, text);
DROP FUNCTION public.restaurant_order_create(uuid, jsonb, jsonb, jsonb, text);
DROP FUNCTION public.restaurant_assert_operator(uuid);
DROP TABLE public.restaurant_order_events;
DROP TABLE public.restaurant_order_items;
DROP TABLE public.restaurant_orders;
DROP TABLE public.restaurant_order_counters;

COMMIT;

SELECT 'desfeito' AS resultado;
