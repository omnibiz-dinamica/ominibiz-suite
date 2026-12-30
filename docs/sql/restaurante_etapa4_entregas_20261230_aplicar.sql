-- =====================================================================
-- OmniBiz · 30/12/2026 — Restaurante & Delivery · ETAPA 4: ZONAS E ENTREGADORES
--
-- * Zonas de entrega: nome, taxa, pedido mínimo, tempo estimado e códigos
--   postais (prefixos). A taxa do pedido passa a vir da ZONA (calculada no
--   banco); se a empresa tem zonas ativas, a entrega exige escolher uma.
-- * Entregadores: nome, telefone, veículo; atribuição a pedidos de entrega.
-- * Hora de saída e de entrega registadas sozinhas (saiu / entregue).
--
-- Altera só objetos restaurant_* das Etapas 1-2: acrescenta tabelas e colunas
-- e SUBSTITUI restaurant_order_create (cópia guardada em _omnibiz_fn_backup,
-- tag restaurante_etapa4_20261230). Lojas e outros módulos não mudam.
-- Desfazer: restaurante_etapa4_entregas_20261230_desfazer.sql
-- =====================================================================
BEGIN;

DO $g$
BEGIN
  IF to_regclass('public.restaurant_orders') IS NULL THEN
    RAISE EXCEPTION 'PARAR: falta a Etapa 2 (Pedidos). Nada foi alterado.';
  END IF;
  IF to_regclass('public.restaurant_delivery_zones') IS NOT NULL THEN
    RAISE EXCEPTION 'PARAR: a Etapa 4 do Restaurante já foi aplicada. Nada foi alterado.';
  END IF;
  IF to_regclass('public._omnibiz_fn_backup') IS NULL THEN
    RAISE EXCEPTION 'PARAR: falta a tabela _omnibiz_fn_backup. Nada foi alterado.';
  END IF;
  IF (SELECT md5(prosrc) FROM pg_proc WHERE oid = 'public.restaurant_order_create(uuid,jsonb,jsonb,jsonb,text)'::regprocedure)
     <> 'de2686f88b6345138009672549837504' THEN
    RAISE EXCEPTION 'PARAR: restaurant_order_create não é a versão da Etapa 2 (foi alterada). Nada foi alterado.';
  END IF;
END
$g$;

-- Cópia da função atual (para o desfazer)
INSERT INTO public._omnibiz_fn_backup (tag, fn, def, def_md5)
SELECT 'restaurante_etapa4_20261230_create', 'restaurant_order_create(uuid,jsonb,jsonb,jsonb,text)', d, md5(d)
  FROM (SELECT pg_get_functiondef('public.restaurant_order_create(uuid,jsonb,jsonb,jsonb,text)'::regprocedure) AS d) x;

-- ---------------------------------------------------------------- zonas
CREATE TABLE public.restaurant_delivery_zones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 80),
  fee numeric(12,2) NOT NULL DEFAULT 0 CHECK (fee >= 0),
  min_order numeric(12,2) NOT NULL DEFAULT 0 CHECK (min_order >= 0),
  eta_minutes integer CHECK (eta_minutes IS NULL OR eta_minutes BETWEEN 1 AND 600),
  -- Prefixos de código postal, ex.: {1000,1050,"2790-0"} (comparados sem espaços, em maiúsculas)
  postal_prefixes text[] NOT NULL DEFAULT '{}',
  sort_order integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT restaurant_zones_prefixes_size CHECK (cardinality(postal_prefixes) <= 200)
);
CREATE UNIQUE INDEX uq_restaurant_zones_company_name ON public.restaurant_delivery_zones(company_id, lower(btrim(name)));
CREATE TRIGGER trg_restaurant_zones_updated BEFORE UPDATE ON public.restaurant_delivery_zones FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ---------------------------------------------------------------- entregadores
CREATE TABLE public.restaurant_couriers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 80),
  phone text CHECK (phone IS NULL OR length(phone) <= 40),
  vehicle text CHECK (vehicle IS NULL OR length(vehicle) <= 60),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX uq_restaurant_couriers_company_name ON public.restaurant_couriers(company_id, lower(btrim(name)));
CREATE TRIGGER trg_restaurant_couriers_updated BEFORE UPDATE ON public.restaurant_couriers FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ---------------------------------------------------------------- pedidos: novas colunas
ALTER TABLE public.restaurant_orders
  ADD COLUMN zone_id uuid REFERENCES public.restaurant_delivery_zones(id) ON DELETE SET NULL,
  ADD COLUMN zone_name text,
  ADD COLUMN delivery_postal_code text CHECK (delivery_postal_code IS NULL OR length(delivery_postal_code) <= 20),
  ADD COLUMN courier_id uuid REFERENCES public.restaurant_couriers(id) ON DELETE SET NULL,
  ADD COLUMN courier_name text,
  ADD COLUMN dispatched_at timestamptz,
  ADD COLUMN delivered_at timestamptz;
CREATE INDEX idx_restaurant_orders_courier ON public.restaurant_orders(company_id, courier_id) WHERE courier_id IS NOT NULL;

ALTER TABLE public.restaurant_order_events DROP CONSTRAINT restaurant_order_events_kind_check;
ALTER TABLE public.restaurant_order_events ADD CONSTRAINT restaurant_order_events_kind_check
  CHECK (kind IN ('criado','estado','pago','cancelado','entregador'));

-- Hora de saída e de entrega, sozinhas
CREATE OR REPLACE FUNCTION public.restaurant_orders_delivery_times()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.status = 'saiu' AND OLD.status IS DISTINCT FROM 'saiu' THEN NEW.dispatched_at := now(); END IF;
  IF NEW.status = 'entregue' AND OLD.status IS DISTINCT FROM 'entregue' THEN NEW.delivered_at := now(); END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_restaurant_orders_delivery_times BEFORE UPDATE OF status ON public.restaurant_orders
  FOR EACH ROW EXECUTE FUNCTION public.restaurant_orders_delivery_times();

-- ---------------------------------------------------------------- permissões
DO $r$
DECLARE t text; m text;
BEGIN
  FOR t, m IN SELECT * FROM (VALUES ('restaurant_delivery_zones','restaurant_delivery_zones'),
                                    ('restaurant_couriers','restaurant_couriers')) v LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
    EXECUTE format($p$CREATE POLICY %I ON public.%I FOR SELECT TO authenticated
      USING (public.is_super_admin(auth.uid()) OR (public.company_module_enabled(company_id, %L)
             AND public.is_company_member(auth.uid(), company_id)))$p$, t || '_select', t, m);
    EXECUTE format($p$CREATE POLICY %I ON public.%I FOR ALL TO authenticated
      USING (public.is_super_admin(auth.uid()) OR (public.company_module_enabled(company_id, %L)
             AND public.is_company_manager(auth.uid(), company_id)))
      WITH CHECK (public.is_super_admin(auth.uid()) OR (public.company_module_enabled(company_id, %L)
             AND public.is_company_manager(auth.uid(), company_id)))$p$, t || '_write', t, m, m);
  END LOOP;
END
$r$;

-- ---------------------------------------------------------------- criar pedido (com zona)
CREATE OR REPLACE FUNCTION public.restaurant_order_create(
  _company_id uuid, _items jsonb, _order jsonb, _payment jsonb, _idempotency_key text
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_mgr boolean;
  v_existing record;
  v_rule text;
  v_channel text := _order->>'channel';
  v_tz text; v_day date; v_num int; v_order uuid;
  v_line jsonb; v_pos int := 0;
  v_item public.restaurant_menu_items%ROWTYPE;
  v_half public.restaurant_menu_items%ROWTYPE;
  v_has_sizes boolean; v_size_name text; v_base numeric(12,2); v_half_base numeric(12,2);
  v_qty int; v_mods jsonb; v_mod_total numeric(12,2); v_unit numeric(12,2);
  v_opt_ids uuid[]; v_found int;
  v_lines jsonb := '[]'::jsonb;
  v_subtotal numeric(12,2) := 0; v_discount numeric(12,2); v_fee numeric(12,2); v_total numeric(12,2);
  v_method text; v_amount numeric(12,2); v_change numeric(12,2);
  g record;
  v_zone public.restaurant_delivery_zones%ROWTYPE;
  v_postal text := left(NULLIF(upper(btrim(_order->>'delivery_postal_code')), ''), 20);
BEGIN
  v_mgr := public.restaurant_assert_operator(_company_id);

  IF _idempotency_key IS NULL OR length(_idempotency_key) < 8 OR length(_idempotency_key) > 100 THEN
    RAISE EXCEPTION 'Chave de gravação inválida' USING ERRCODE = '22023';
  END IF;
  SELECT id, number INTO v_existing FROM public.restaurant_orders WHERE company_id = _company_id AND idempotency_key = _idempotency_key;
  IF v_existing.id IS NOT NULL THEN
    RETURN jsonb_build_object('success', true, 'idempotent_replay', true, 'order_id', v_existing.id, 'number', v_existing.number);
  END IF;

  IF v_channel IS NULL OR v_channel NOT IN ('balcao','levar','entrega') THEN
    RAISE EXCEPTION 'Escolha balcão, para levar ou entrega' USING ERRCODE = '22023';
  END IF;
  IF v_channel = 'entrega' AND (NULLIF(btrim(_order->>'delivery_address'), '') IS NULL OR NULLIF(btrim(_order->>'customer_phone'), '') IS NULL) THEN
    RAISE EXCEPTION 'Para entrega indique a morada e o telefone do cliente' USING ERRCODE = '22023';
  END IF;
  -- Etapa 4: zona de entrega (taxa e pedido mínimo vêm da zona, nunca do ecrã)
  IF NULLIF(_order->>'zone_id', '') IS NOT NULL THEN
    IF v_channel <> 'entrega' THEN
      RAISE EXCEPTION 'Zona de entrega só se aplica a pedidos de entrega' USING ERRCODE = '22023';
    END IF;
    SELECT * INTO v_zone FROM public.restaurant_delivery_zones
     WHERE id = (_order->>'zone_id')::uuid AND company_id = _company_id AND active;
    IF v_zone.id IS NULL THEN
      RAISE EXCEPTION 'Zona de entrega inválida, inativa ou de outra empresa' USING ERRCODE = '22023';
    END IF;
  ELSIF v_channel = 'entrega'
        AND public.company_module_enabled(_company_id, 'restaurant_delivery_zones')
        AND EXISTS (SELECT 1 FROM public.restaurant_delivery_zones WHERE company_id = _company_id AND active) THEN
    RAISE EXCEPTION 'Escolha a zona de entrega' USING ERRCODE = '22023';
  END IF;

  IF _items IS NULL OR jsonb_typeof(_items) <> 'array' OR jsonb_array_length(_items) = 0 THEN
    RAISE EXCEPTION 'O pedido precisa de pelo menos um produto' USING ERRCODE = '22023';
  END IF;
  IF jsonb_array_length(_items) > 100 THEN
    RAISE EXCEPTION 'Pedido com demasiadas linhas' USING ERRCODE = '22023';
  END IF;

  SELECT COALESCE((SELECT half_price_rule FROM public.restaurant_settings WHERE company_id = _company_id), 'maior') INTO v_rule;

  FOR v_line IN SELECT * FROM jsonb_array_elements(_items) LOOP
    v_pos := v_pos + 1;
    BEGIN
      v_qty := (v_line->>'quantity')::int;
    EXCEPTION WHEN others THEN v_qty := NULL;
    END;
    IF v_qty IS NULL OR v_qty < 1 OR v_qty > 99 THEN
      RAISE EXCEPTION 'Quantidade inválida na linha %', v_pos USING ERRCODE = '22023';
    END IF;

    SELECT * INTO v_item FROM public.restaurant_menu_items
     WHERE id = NULLIF(v_line->>'item_id','')::uuid AND company_id = _company_id AND active;
    IF v_item.id IS NULL THEN
      RAISE EXCEPTION 'Produto inválido, inativo ou de outra empresa (linha %)', v_pos USING ERRCODE = '22023';
    END IF;

    -- preço base: tamanho (se o produto tem tamanhos) ou preço do produto
    v_has_sizes := EXISTS (SELECT 1 FROM public.restaurant_item_sizes WHERE item_id = v_item.id AND active);
    v_size_name := NULL;
    IF v_has_sizes THEN
      SELECT name, price INTO v_size_name, v_base FROM public.restaurant_item_sizes
       WHERE id = NULLIF(v_line->>'size_id','')::uuid AND item_id = v_item.id AND company_id = _company_id AND active;
      IF v_size_name IS NULL THEN
        RAISE EXCEPTION 'Escolha o tamanho de "%"', v_item.name USING ERRCODE = '22023';
      END IF;
    ELSE
      IF NULLIF(v_line->>'size_id','') IS NOT NULL THEN
        RAISE EXCEPTION '"%" não tem tamanhos', v_item.name USING ERRCODE = '22023';
      END IF;
      v_base := v_item.price;
    END IF;

    -- meio a meio
    v_half := NULL;
    IF NULLIF(v_line->>'half_item_id','') IS NOT NULL THEN
      SELECT * INTO v_half FROM public.restaurant_menu_items
       WHERE id = (v_line->>'half_item_id')::uuid AND company_id = _company_id AND active;
      IF v_half.id IS NULL OR NOT v_item.allow_half OR NOT v_half.allow_half OR v_half.id = v_item.id THEN
        RAISE EXCEPTION 'Meio a meio inválido em "%"', v_item.name USING ERRCODE = '22023';
      END IF;
      IF v_has_sizes THEN
        SELECT price INTO v_half_base FROM public.restaurant_item_sizes
         WHERE item_id = v_half.id AND active AND lower(btrim(name)) = lower(btrim(v_size_name));
        IF v_half_base IS NULL THEN
          RAISE EXCEPTION '"%" não existe no tamanho %', v_half.name, v_size_name USING ERRCODE = '22023';
        END IF;
      ELSE
        IF EXISTS (SELECT 1 FROM public.restaurant_item_sizes WHERE item_id = v_half.id AND active) THEN
          RAISE EXCEPTION '"%" e "%" não têm os mesmos tamanhos', v_item.name, v_half.name USING ERRCODE = '22023';
        END IF;
        v_half_base := v_half.price;
      END IF;
      v_base := CASE WHEN v_rule = 'media' THEN round((v_base + v_half_base) / 2, 2) ELSE greatest(v_base, v_half_base) END;
    END IF;

    -- extras: opções ativas, de grupos ativos ligados ao produto, sem repetir, dentro de mín./máx.
    v_opt_ids := ARRAY[]::uuid[];
    IF v_line ? 'option_ids' AND jsonb_typeof(v_line->'option_ids') = 'array' THEN
      SELECT COALESCE(array_agg(x::uuid), ARRAY[]::uuid[]) INTO v_opt_ids FROM jsonb_array_elements_text(v_line->'option_ids') x;
    END IF;
    IF cardinality(v_opt_ids) <> (SELECT count(DISTINCT u) FROM unnest(v_opt_ids) u) THEN
      RAISE EXCEPTION 'Extra repetido em "%"', v_item.name USING ERRCODE = '22023';
    END IF;
    SELECT count(*), COALESCE(sum(o.price_delta), 0),
           COALESCE(jsonb_agg(jsonb_build_object('option_id', o.id, 'group', mg.name, 'name', o.name, 'price', o.price_delta)
                              ORDER BY mg.sort_order, o.sort_order), '[]'::jsonb)
      INTO v_found, v_mod_total, v_mods
      FROM public.restaurant_modifier_options o
      JOIN public.restaurant_modifier_groups mg ON mg.id = o.group_id AND mg.active
      JOIN public.restaurant_item_modifier_groups l ON l.group_id = mg.id AND l.item_id = v_item.id
     WHERE o.id = ANY (v_opt_ids) AND o.company_id = _company_id AND o.active;
    IF v_found <> cardinality(v_opt_ids) THEN
      RAISE EXCEPTION 'Extra inválido ou indisponível em "%"', v_item.name USING ERRCODE = '22023';
    END IF;
    FOR g IN
      SELECT mg.name, mg.min_select, mg.max_select,
             (SELECT count(*) FROM public.restaurant_modifier_options o WHERE o.group_id = mg.id AND o.id = ANY (v_opt_ids)) AS n
        FROM public.restaurant_item_modifier_groups l
        JOIN public.restaurant_modifier_groups mg ON mg.id = l.group_id AND mg.active
       WHERE l.item_id = v_item.id
    LOOP
      IF g.n < g.min_select OR g.n > g.max_select THEN
        RAISE EXCEPTION 'Em "%": escolha entre % e % em %', v_item.name, g.min_select, g.max_select, g.name USING ERRCODE = '22023';
      END IF;
    END LOOP;

    v_unit := v_base + v_mod_total;
    v_subtotal := v_subtotal + round(v_unit * v_qty, 2);
    v_lines := v_lines || jsonb_build_array(jsonb_build_object(
      'position', v_pos, 'item_id', v_item.id, 'name', v_item.name, 'size_name', v_size_name,
      'half_item_id', v_half.id, 'half_name', v_half.name, 'modifiers', v_mods,
      'notes', left(NULLIF(btrim(v_line->>'notes'), ''), 200),
      'quantity', v_qty, 'unit_price', v_unit, 'line_total', round(v_unit * v_qty, 2)));
  END LOOP;

  -- desconto (só gestor) e taxa de entrega (só entrega)
  v_discount := round(COALESCE(NULLIF(_order->>'discount','')::numeric, 0), 2);
  IF v_discount < 0 OR v_discount > v_subtotal THEN RAISE EXCEPTION 'Desconto inválido' USING ERRCODE = '22023'; END IF;
  IF v_discount > 0 AND NOT v_mgr THEN RAISE EXCEPTION 'Só um gestor pode dar desconto' USING ERRCODE = '42501'; END IF;
  v_fee := round(COALESCE(NULLIF(_order->>'delivery_fee','')::numeric, 0), 2);
  IF v_fee < 0 OR (v_channel <> 'entrega' AND v_fee > 0) THEN RAISE EXCEPTION 'Taxa de entrega inválida' USING ERRCODE = '22023'; END IF;
  IF v_zone.id IS NOT NULL THEN
    v_fee := v_zone.fee;
    IF (v_subtotal - v_discount) < v_zone.min_order THEN
      RAISE EXCEPTION 'Pedido mínimo para a zona %: %', v_zone.name, v_zone.min_order USING ERRCODE = '22023';
    END IF;
  END IF;
  v_total := v_subtotal - v_discount + v_fee;

  -- pagamento
  v_method := NULL; v_amount := NULL; v_change := NULL;
  IF _payment IS NOT NULL AND jsonb_typeof(_payment) = 'object' THEN
    v_method := _payment->>'method';
    v_amount := round(NULLIF(_payment->>'amount','')::numeric, 2);
    IF v_method IS NULL OR v_method NOT IN ('dinheiro','cartao','mbway','multibanco','pix','transferencia','outro') THEN
      RAISE EXCEPTION 'Forma de pagamento inválida' USING ERRCODE = '22023';
    END IF;
    IF v_amount IS NULL OR v_amount < v_total THEN
      RAISE EXCEPTION 'Valor recebido inferior ao total (%)', v_total USING ERRCODE = '22023';
    END IF;
    IF v_method <> 'dinheiro' AND v_amount <> v_total THEN
      RAISE EXCEPTION 'Só há troco em dinheiro' USING ERRCODE = '22023';
    END IF;
    v_change := v_amount - v_total;
  END IF;

  SELECT COALESCE(NULLIF(c.timezone, ''), 'Europe/Lisbon') INTO v_tz FROM public.companies c WHERE c.id = _company_id;
  v_day := (now() AT TIME ZONE v_tz)::date;

  BEGIN
    INSERT INTO public.restaurant_order_counters (company_id, day, last_number) VALUES (_company_id, v_day, 0)
    ON CONFLICT (company_id, day) DO NOTHING;
    UPDATE public.restaurant_order_counters SET last_number = last_number + 1
     WHERE company_id = _company_id AND day = v_day RETURNING last_number INTO v_num;

    INSERT INTO public.restaurant_orders (company_id, day, number, channel, customer_name, customer_phone, delivery_address, notes,
      subtotal, discount, delivery_fee, total, payment_status, payment_method, paid_amount, change_amount, paid_at,
      half_price_rule, created_by, idempotency_key, zone_id, zone_name, delivery_postal_code)
    VALUES (_company_id, v_day, v_num, v_channel,
      left(NULLIF(btrim(_order->>'customer_name'), ''), 120), left(NULLIF(btrim(_order->>'customer_phone'), ''), 40),
      CASE WHEN v_channel = 'entrega' THEN left(NULLIF(btrim(_order->>'delivery_address'), ''), 300) END,
      left(NULLIF(btrim(_order->>'notes'), ''), 500),
      v_subtotal, v_discount, v_fee, v_total,
      CASE WHEN v_method IS NULL THEN 'a_pagar' ELSE 'pago' END, v_method, v_amount, v_change,
      CASE WHEN v_method IS NULL THEN NULL ELSE now() END,
      v_rule, v_uid, _idempotency_key, v_zone.id, v_zone.name,
      CASE WHEN v_channel = 'entrega' THEN v_postal END)
    RETURNING id INTO v_order;
  EXCEPTION WHEN unique_violation THEN
    -- duplo clique / reenvio em paralelo: devolve o pedido já gravado
    SELECT id, number INTO v_existing FROM public.restaurant_orders WHERE company_id = _company_id AND idempotency_key = _idempotency_key;
    IF v_existing.id IS NOT NULL THEN
      RETURN jsonb_build_object('success', true, 'idempotent_replay', true, 'order_id', v_existing.id, 'number', v_existing.number);
    END IF;
    RAISE;
  END;

  INSERT INTO public.restaurant_order_items (company_id, order_id, position, item_id, name, size_name, half_item_id, half_name,
    modifiers, notes, quantity, unit_price, line_total)
  SELECT _company_id, v_order, l.position, l.item_id, l.name, l.size_name, l.half_item_id, l.half_name,
         l.modifiers, l.notes, l.quantity, l.unit_price, l.line_total
    FROM jsonb_to_recordset(v_lines) AS l(position int, item_id uuid, name text, size_name text, half_item_id uuid, half_name text,
                                          modifiers jsonb, notes text, quantity int, unit_price numeric, line_total numeric);

  INSERT INTO public.restaurant_order_events (company_id, order_id, kind, to_status, user_id, details)
  VALUES (_company_id, v_order, 'criado', 'novo', v_uid,
          jsonb_build_object('total', v_total, 'channel', v_channel, 'payment', COALESCE(v_method, 'a_pagar'), 'zone', v_zone.name));

  RETURN jsonb_build_object('success', true, 'idempotent_replay', false, 'order_id', v_order, 'number', v_num,
                            'total', v_total, 'change', v_change, 'delivery_fee', v_fee);
END $$;

-- ---------------------------------------------------------------- atribuir entregador
CREATE OR REPLACE FUNCTION public.restaurant_order_assign_courier(_order_id uuid, _courier_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_o public.restaurant_orders%ROWTYPE; v_c public.restaurant_couriers%ROWTYPE;
BEGIN
  SELECT * INTO v_o FROM public.restaurant_orders WHERE id = _order_id FOR UPDATE;
  IF v_o.id IS NULL THEN RAISE EXCEPTION 'Pedido não encontrado' USING ERRCODE = '22023'; END IF;
  PERFORM public.restaurant_assert_operator(v_o.company_id);
  IF v_o.channel <> 'entrega' THEN RAISE EXCEPTION 'Só pedidos de entrega têm entregador' USING ERRCODE = '22023'; END IF;
  IF v_o.status IN ('entregue','cancelado') THEN RAISE EXCEPTION 'Pedido já terminado' USING ERRCODE = '22023'; END IF;
  IF _courier_id IS NOT NULL THEN
    IF NOT public.company_module_enabled(v_o.company_id, 'restaurant_couriers') AND NOT public.is_super_admin(auth.uid()) THEN
      RAISE EXCEPTION 'O módulo de entregadores não está ativo nesta empresa' USING ERRCODE = '42501';
    END IF;
    SELECT * INTO v_c FROM public.restaurant_couriers WHERE id = _courier_id AND company_id = v_o.company_id AND active;
    IF v_c.id IS NULL THEN RAISE EXCEPTION 'Entregador inválido, inativo ou de outra empresa' USING ERRCODE = '22023'; END IF;
  END IF;
  IF v_o.courier_id IS NOT DISTINCT FROM _courier_id THEN
    RETURN jsonb_build_object('success', true, 'unchanged', true);
  END IF;
  UPDATE public.restaurant_orders SET courier_id = v_c.id, courier_name = v_c.name WHERE id = _order_id;
  INSERT INTO public.restaurant_order_events (company_id, order_id, kind, user_id, details)
  VALUES (v_o.company_id, _order_id, 'entregador', auth.uid(),
          jsonb_build_object('from', v_o.courier_name, 'to', v_c.name));
  RETURN jsonb_build_object('success', true, 'courier', v_c.name);
END $$;

REVOKE ALL ON FUNCTION public.restaurant_order_assign_courier(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.restaurant_order_assign_courier(uuid, uuid) TO authenticated, service_role;

COMMIT;

-- Verificação (só leitura)
SELECT jsonb_build_object(
  'zonas', to_regclass('public.restaurant_delivery_zones') IS NOT NULL,
  'entregadores', to_regclass('public.restaurant_couriers') IS NOT NULL,
  'colunas_pedidos', (SELECT count(*) FROM information_schema.columns WHERE table_schema='public' AND table_name='restaurant_orders'
                      AND column_name IN ('zone_id','zone_name','delivery_postal_code','courier_id','courier_name','dispatched_at','delivered_at')),
  'funcao_criar_nova', (SELECT prosrc LIKE '%restaurant_delivery_zones%' FROM pg_proc WHERE proname = 'restaurant_order_create'),
  'copia_guardada', EXISTS (SELECT 1 FROM public._omnibiz_fn_backup WHERE tag = 'restaurante_etapa4_20261230_create')
) AS resultado;
