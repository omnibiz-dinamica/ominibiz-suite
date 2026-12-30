-- =====================================================================
-- OmniBiz · 30/12/2026 — Restaurante & Delivery · ETAPA 1: MENU
--
-- Base do módulo de restaurante/pizzaria: categorias, produtos com foto,
-- tamanhos (com preço por tamanho), pizza meio a meio e grupos de extras
-- (bordas, ingredientes extra, etc.).
--
-- Só ACRESCENTA tabelas novas com o prefixo restaurant_. Não altera nenhuma
-- tabela, função ou regra existente (Lojas, Ponto, Tarefas… ficam iguais).
-- Leitura: membros da empresa com o módulo "restaurant_menu" ligado.
-- Escrita: gestores/owners da empresa (ou super admin). Tudo com company_id.
--
-- ANTES de correr: criar no Lovable (Cloud > Storage > New bucket) o bucket
-- "restaurant-menu" marcado como PÚBLICO (as fotos do cardápio vão aparecer
-- também no cardápio online). Este SQL para (PARAR) se o bucket não existir.
-- Desfazer: restaurante_etapa1_menu_20261230_desfazer.sql
-- =====================================================================
BEGIN;

DO $g$
BEGIN
  IF to_regclass('public.restaurant_menu_items') IS NOT NULL THEN
    RAISE EXCEPTION 'PARAR: a Etapa 1 do Restaurante já foi aplicada. Nada foi alterado.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'restaurant-menu') THEN
    RAISE EXCEPTION 'PARAR: falta criar o bucket "restaurant-menu" (público) em Cloud > Storage. Nada foi alterado.';
  END IF;
  IF to_regprocedure('public.company_module_enabled(uuid,text)') IS NULL
     OR to_regprocedure('public.is_company_manager(uuid,uuid)') IS NULL
     OR to_regprocedure('public.is_company_member(uuid,uuid)') IS NULL
     OR to_regprocedure('public.is_super_admin(uuid)') IS NULL
     OR to_regprocedure('public.touch_updated_at()') IS NULL THEN
    RAISE EXCEPTION 'PARAR: faltam funções base (company_module_enabled, is_company_manager, is_company_member, is_super_admin, touch_updated_at). Nada foi alterado.';
  END IF;
END
$g$;

-- ---------------------------------------------------------------- definições
CREATE TABLE public.restaurant_settings (
  company_id uuid PRIMARY KEY REFERENCES public.companies(id) ON DELETE CASCADE,
  -- Preço da pizza meio a meio: 'maior' = metade mais cara; 'media' = média das duas.
  half_price_rule text NOT NULL DEFAULT 'maior' CHECK (half_price_rule IN ('maior','media')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------- categorias
CREATE TABLE public.restaurant_menu_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 80),
  color text CHECK (color IS NULL OR color ~ '^#[0-9A-Fa-f]{6}$'),
  sort_order integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX uq_restaurant_categories_company_name ON public.restaurant_menu_categories(company_id, lower(btrim(name)));
CREATE INDEX idx_restaurant_categories_company ON public.restaurant_menu_categories(company_id, sort_order);

-- ---------------------------------------------------------------- produtos
CREATE TABLE public.restaurant_menu_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  category_id uuid REFERENCES public.restaurant_menu_categories(id) ON DELETE SET NULL,
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 120),
  description text CHECK (description IS NULL OR length(description) <= 500),
  -- Foto no bucket restaurant-menu, sempre dentro da pasta da empresa: <company_id>/...
  photo_path text,
  -- Preço base (produto sem tamanhos). Com tamanhos, vale o preço de cada tamanho.
  price numeric(12,2) NOT NULL DEFAULT 0 CHECK (price >= 0),
  is_pizza boolean NOT NULL DEFAULT false,
  -- Só para pizza: permite meio a meio com outra pizza que também o permita.
  allow_half boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT restaurant_items_half_only_pizza CHECK (NOT allow_half OR is_pizza)
);
CREATE UNIQUE INDEX uq_restaurant_items_company_name ON public.restaurant_menu_items(company_id, lower(btrim(name)));
CREATE INDEX idx_restaurant_items_company ON public.restaurant_menu_items(company_id, category_id, sort_order);

-- ---------------------------------------------------------------- tamanhos
CREATE TABLE public.restaurant_item_sizes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  item_id uuid NOT NULL REFERENCES public.restaurant_menu_items(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 40),
  price numeric(12,2) NOT NULL CHECK (price >= 0),
  sort_order integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX uq_restaurant_sizes_item_name ON public.restaurant_item_sizes(item_id, lower(btrim(name)));
CREATE INDEX idx_restaurant_sizes_item ON public.restaurant_item_sizes(item_id, sort_order);

-- ---------------------------------------------------------------- extras (bordas, ingredientes…)
CREATE TABLE public.restaurant_modifier_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 60),
  min_select integer NOT NULL DEFAULT 0 CHECK (min_select >= 0),
  max_select integer NOT NULL DEFAULT 1 CHECK (max_select >= 1),
  sort_order integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT restaurant_groups_min_le_max CHECK (min_select <= max_select)
);
CREATE UNIQUE INDEX uq_restaurant_groups_company_name ON public.restaurant_modifier_groups(company_id, lower(btrim(name)));

CREATE TABLE public.restaurant_modifier_options (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  group_id uuid NOT NULL REFERENCES public.restaurant_modifier_groups(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 60),
  price_delta numeric(12,2) NOT NULL DEFAULT 0 CHECK (price_delta >= 0),
  sort_order integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX uq_restaurant_options_group_name ON public.restaurant_modifier_options(group_id, lower(btrim(name)));

-- Que grupos de extras cada produto oferece
CREATE TABLE public.restaurant_item_modifier_groups (
  item_id uuid NOT NULL REFERENCES public.restaurant_menu_items(id) ON DELETE CASCADE,
  group_id uuid NOT NULL REFERENCES public.restaurant_modifier_groups(id) ON DELETE CASCADE,
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  sort_order integer NOT NULL DEFAULT 0,
  PRIMARY KEY (item_id, group_id)
);

-- ---------------------------------------------------------------- validação (mesma empresa)
CREATE OR REPLACE FUNCTION public.restaurant_menu_validate()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE v uuid;
BEGIN
  IF TG_TABLE_NAME = 'restaurant_menu_items' THEN
    IF NEW.category_id IS NOT NULL THEN
      SELECT company_id INTO v FROM public.restaurant_menu_categories WHERE id = NEW.category_id;
      IF v IS DISTINCT FROM NEW.company_id THEN
        RAISE EXCEPTION 'A categoria pertence a outra empresa ou não existe' USING ERRCODE = '23503';
      END IF;
    END IF;
    IF NEW.photo_path IS NOT NULL AND NEW.photo_path NOT LIKE NEW.company_id::text || '/%' THEN
      RAISE EXCEPTION 'Foto fora da pasta da empresa' USING ERRCODE = '42501';
    END IF;
    IF NOT NEW.is_pizza THEN NEW.allow_half := false; END IF;
  ELSIF TG_TABLE_NAME = 'restaurant_item_sizes' OR TG_TABLE_NAME = 'restaurant_item_modifier_groups' THEN
    SELECT company_id INTO v FROM public.restaurant_menu_items WHERE id = NEW.item_id;
    IF v IS DISTINCT FROM NEW.company_id THEN
      RAISE EXCEPTION 'O produto pertence a outra empresa ou não existe' USING ERRCODE = '23503';
    END IF;
    IF TG_TABLE_NAME = 'restaurant_item_modifier_groups' THEN
      SELECT company_id INTO v FROM public.restaurant_modifier_groups WHERE id = NEW.group_id;
      IF v IS DISTINCT FROM NEW.company_id THEN
        RAISE EXCEPTION 'O grupo de extras pertence a outra empresa ou não existe' USING ERRCODE = '23503';
      END IF;
    END IF;
  ELSIF TG_TABLE_NAME = 'restaurant_modifier_options' THEN
    SELECT company_id INTO v FROM public.restaurant_modifier_groups WHERE id = NEW.group_id;
    IF v IS DISTINCT FROM NEW.company_id THEN
      RAISE EXCEPTION 'O grupo de extras pertence a outra empresa ou não existe' USING ERRCODE = '23503';
    END IF;
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER trg_restaurant_items_validate BEFORE INSERT OR UPDATE ON public.restaurant_menu_items
  FOR EACH ROW EXECUTE FUNCTION public.restaurant_menu_validate();
CREATE TRIGGER trg_restaurant_sizes_validate BEFORE INSERT OR UPDATE ON public.restaurant_item_sizes
  FOR EACH ROW EXECUTE FUNCTION public.restaurant_menu_validate();
CREATE TRIGGER trg_restaurant_item_groups_validate BEFORE INSERT OR UPDATE ON public.restaurant_item_modifier_groups
  FOR EACH ROW EXECUTE FUNCTION public.restaurant_menu_validate();
CREATE TRIGGER trg_restaurant_options_validate BEFORE INSERT OR UPDATE ON public.restaurant_modifier_options
  FOR EACH ROW EXECUTE FUNCTION public.restaurant_menu_validate();

CREATE TRIGGER trg_restaurant_settings_updated BEFORE UPDATE ON public.restaurant_settings FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_restaurant_categories_updated BEFORE UPDATE ON public.restaurant_menu_categories FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_restaurant_items_updated BEFORE UPDATE ON public.restaurant_menu_items FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_restaurant_sizes_updated BEFORE UPDATE ON public.restaurant_item_sizes FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_restaurant_groups_updated BEFORE UPDATE ON public.restaurant_modifier_groups FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_restaurant_options_updated BEFORE UPDATE ON public.restaurant_modifier_options FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ---------------------------------------------------------------- permissões (RLS)
DO $r$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['restaurant_settings','restaurant_menu_categories','restaurant_menu_items',
                           'restaurant_item_sizes','restaurant_modifier_groups','restaurant_modifier_options',
                           'restaurant_item_modifier_groups'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
    EXECUTE format($p$CREATE POLICY %I ON public.%I FOR SELECT TO authenticated
      USING (public.is_super_admin(auth.uid()) OR (public.company_module_enabled(company_id,'restaurant_menu')
             AND public.is_company_member(auth.uid(), company_id)))$p$, t || '_select', t);
    EXECUTE format($p$CREATE POLICY %I ON public.%I FOR ALL TO authenticated
      USING (public.is_super_admin(auth.uid()) OR (public.company_module_enabled(company_id,'restaurant_menu')
             AND public.is_company_manager(auth.uid(), company_id)))
      WITH CHECK (public.is_super_admin(auth.uid()) OR (public.company_module_enabled(company_id,'restaurant_menu')
             AND public.is_company_manager(auth.uid(), company_id)))$p$, t || '_write', t);
  END LOOP;
END
$r$;

-- ---------------------------------------------------------------- fotos (bucket público restaurant-menu)
-- Ler: público (o bucket é público). Gravar/trocar/apagar: só gestores, na pasta da própria empresa.
-- A verificação fica numa função que nunca dá erro (pasta que não é uuid => false), para não
-- afetar uploads dos outros buckets: o Postgres não garante a ordem de avaliação do AND.
CREATE OR REPLACE FUNCTION public.restaurant_menu_storage_can_write(_name text)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_folder text := split_part(COALESCE(_name, ''), '/', 1); v_company uuid;
BEGIN
  IF v_folder !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN RETURN false; END IF;
  v_company := v_folder::uuid;
  RETURN public.is_super_admin(auth.uid())
      OR (public.company_module_enabled(v_company, 'restaurant_menu') AND public.is_company_manager(auth.uid(), v_company));
END $$;
REVOKE ALL ON FUNCTION public.restaurant_menu_storage_can_write(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.restaurant_menu_storage_can_write(text) TO authenticated;

CREATE POLICY "restaurant-menu manager insert" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'restaurant-menu' AND public.restaurant_menu_storage_can_write(name));
CREATE POLICY "restaurant-menu manager update" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'restaurant-menu' AND public.restaurant_menu_storage_can_write(name))
  WITH CHECK (bucket_id = 'restaurant-menu' AND public.restaurant_menu_storage_can_write(name));
CREATE POLICY "restaurant-menu manager delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'restaurant-menu' AND public.restaurant_menu_storage_can_write(name));

COMMIT;

-- Verificação (só leitura)
SELECT jsonb_build_object(
  'tabelas', (SELECT count(*) FROM pg_tables WHERE schemaname = 'public' AND tablename LIKE 'restaurant\_%'),
  'politicas_tabelas', (SELECT count(*) FROM pg_policies WHERE schemaname = 'public' AND tablename LIKE 'restaurant\_%'),
  'politicas_fotos', (SELECT count(*) FROM pg_policies WHERE schemaname = 'storage' AND policyname LIKE 'restaurant-menu%'),
  'bucket_publico', (SELECT public FROM storage.buckets WHERE id = 'restaurant-menu')
) AS resultado;
