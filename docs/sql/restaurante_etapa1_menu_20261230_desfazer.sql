-- =====================================================================
-- OmniBiz · 30/12/2026 — DESFAZER Restaurante · Etapa 1 (Menu)
-- Remove as tabelas restaurant_* da Etapa 1 e as políticas das fotos.
-- PARA se já houver produtos ou categorias registados (para não perder dados).
-- O bucket "restaurant-menu" não é apagado (apague-o à mão no Storage se quiser).
-- =====================================================================
BEGIN;

DO $g$
BEGIN
  IF to_regclass('public.restaurant_menu_items') IS NULL THEN
    RAISE EXCEPTION 'PARAR: a Etapa 1 do Restaurante não está aplicada. Nada a desfazer.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.restaurant_menu_items) OR EXISTS (SELECT 1 FROM public.restaurant_menu_categories) THEN
    RAISE EXCEPTION 'PARAR: já existem produtos ou categorias no menu. Desfazer apagaria esses dados. Nada foi alterado.';
  END IF;
END
$g$;

DROP POLICY IF EXISTS "restaurant-menu manager insert" ON storage.objects;
DROP POLICY IF EXISTS "restaurant-menu manager update" ON storage.objects;
DROP POLICY IF EXISTS "restaurant-menu manager delete" ON storage.objects;

DROP TABLE public.restaurant_item_modifier_groups;
DROP TABLE public.restaurant_modifier_options;
DROP TABLE public.restaurant_modifier_groups;
DROP TABLE public.restaurant_item_sizes;
DROP TABLE public.restaurant_menu_items;
DROP TABLE public.restaurant_menu_categories;
DROP TABLE public.restaurant_settings;
DROP FUNCTION public.restaurant_menu_validate();
DROP FUNCTION public.restaurant_menu_storage_can_write(text);

COMMIT;

SELECT 'desfeito' AS resultado;
