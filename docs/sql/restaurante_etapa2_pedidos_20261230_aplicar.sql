-- =====================================================================
-- OmniBiz · 30/12/2026 — Restaurante & Delivery · ETAPA 2: PDV E PEDIDOS
--
-- Pedidos do PDV touch (balcão, para levar, entrega), com número diário,
-- estados (novo → em preparo → pronto → saiu → entregue / cancelado),
-- pagamento na hora ou na entrega e histórico de cada mudança.
--
-- Regras críticas no banco (o ecrã nunca define preços):
--   * preço vem do Menu (tamanho, meio a meio pela regra da empresa, extras);
--   * mínimos/máximos dos grupos de extras validados;
--   * gravação idempotente (mesma chave = mesmo pedido, nunca duplica);
--   * tudo por company_id e só com o módulo "restaurant_orders" ativo;
--   * desconto só gestor; cancelar: gestor, ou quem criou enquanto "novo".
--
-- Só ACRESCENTA tabelas/funções restaurant_*. Não altera Lojas nem outros módulos.
-- Requer a Etapa 1 (Menu). Desfazer: restaurante_etapa2_pedidos_20261230_desfazer.sql
-- =====================================================================
BEGIN;

DO $g$
BEGIN
  IF to_regclass('public.restaurant_menu_items') IS NULL THEN
    RAISE EXCEPTION 'PARAR: falta a Etapa 1 (Menu). Aplique primeiro restaurante_etapa1_menu_20261230_aplicar.sql. Nada foi alterado.';
  END IF;
  IF to_regclass('public.restaurant_orders') IS NOT NULL THEN
    RAISE EXCEPTION 'PARAR: a Etapa 2 do Restaurante já foi aplicada. Nada foi alterado.';
  END IF;
END
$g$;

-- ---------------------------------------------------------------- numeração diária
CREATE TABLE public.restaurant_order_counters (
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  day date NOT NULL,
  last_number integer NOT NULL DEFAULT 0,
  PRIMARY KEY (company_id, day)
);

-- ---------------------------------------------------------------- pedidos
CREATE TABLE public.restaurant_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  day date NOT NULL,
  number integer NOT NULL CHECK (number > 0),
  channel text NOT NULL CHECK (channel IN ('balcao','levar','entrega')),
  status text NOT NULL DEFAULT 'novo' CHECK (status IN ('novo','em_preparo','pronto','saiu','entregue','cancelado')),
  customer_name text CHECK (customer_name IS NULL OR length(customer_name) <= 120),
  customer_phone text CHECK (customer_phone IS NULL OR length(customer_phone) <= 40),
  delivery_address text CHECK (delivery_address IS NULL OR length(delivery_address) <= 300),
  notes text CHECK (notes IS NULL OR length(notes) <= 500),
  subtotal numeric(12,2) NOT NULL CHECK (subtotal >= 0),
  discount numeric(12,2) NOT NULL DEFAULT 0 CHECK (discount >= 0),
  delivery_fee numeric(12,2) NOT NULL DEFAULT 0 CHECK (delivery_fee >= 0),
  total numeric(12,2) NOT NULL CHECK (total >= 0),
  payment_status text NOT NULL DEFAULT 'a_pagar' CHECK (payment_status IN ('pago','a_pagar')),
  payment_method text CHECK (payment_method IS NULL OR payment_method IN ('dinheiro','cartao','mbway','multibanco','pix','transferencia','outro')),
  paid_amount numeric(12,2),
  change_amount numeric(12,2),
  paid_at timestamptz,
  half_price_rule text NOT NULL CHECK (half_price_rule IN ('maior','media')),
  created_by uuid REFERENCES public.profiles(id) ON DELETE NO ACTION,
  cancelled_by uuid REFERENCES public.profiles(id) ON DELETE NO ACTION,
  cancelled_at timestamptz,
  cancel_reason text,
  idempotency_key text NOT NULL CHECK (length(idempotency_key) BETWEEN 8 AND 100),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT restaurant_orders_total_ok CHECK (total = subtotal - discount + delivery_fee),
  CONSTRAINT restaurant_orders_fee_only_delivery CHECK (channel = 'entrega' OR delivery_fee = 0),
  CONSTRAINT restaurant_orders_paid_fields CHECK (
    (payment_status = 'a_pagar' AND payment_method IS NULL AND paid_at IS NULL)
    OR (payment_status = 'pago' AND payment_method IS NOT NULL AND paid_at IS NOT NULL AND paid_amount >= total)),
  CONSTRAINT restaurant_orders_cancel_fields CHECK (
    (status = 'cancelado') = (cancelled_at IS NOT NULL))
);
CREATE UNIQUE INDEX uq_restaurant_orders_number ON public.restaurant_orders(company_id, day, number);
CREATE UNIQUE INDEX uq_restaurant_orders_idem ON public.restaurant_orders(company_id, idempotency_key);
CREATE INDEX idx_restaurant_orders_company_day ON public.restaurant_orders(company_id, day DESC, number DESC);

CREATE TABLE public.restaurant_order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  order_id uuid NOT NULL REFERENCES public.restaurant_orders(id) ON DELETE CASCADE,
  position integer NOT NULL,
  item_id uuid REFERENCES public.restaurant_menu_items(id) ON DELETE SET NULL,
  name text NOT NULL,
  size_name text,
  half_item_id uuid REFERENCES public.restaurant_menu_items(id) ON DELETE SET NULL,
  half_name text,
  modifiers jsonb NOT NULL DEFAULT '[]'::jsonb,
  notes text CHECK (notes IS NULL OR length(notes) <= 200),
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 99),
  unit_price numeric(12,2) NOT NULL CHECK (unit_price >= 0),
  line_total numeric(12,2) NOT NULL CHECK (line_total >= 0)
);
CREATE INDEX idx_restaurant_order_items_order ON public.restaurant_order_items(order_id, position);

-- Histórico (auditoria) de cada pedido
CREATE TABLE public.restaurant_order_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  order_id uuid NOT NULL REFERENCES public.restaurant_orders(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('criado','estado','pago','cancelado')),
  from_status text,
  to_status text,
  user_id uuid REFERENCES public.profiles(id) ON DELETE NO ACTION,
  details jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_restaurant_order_events_order ON public.restaurant_order_events(order_id, created_at);

CREATE TRIGGER trg_restaurant_orders_updated BEFORE UPDATE ON public.restaurant_orders
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ---------------------------------------------------------------- leitura (RLS); escrita só por RPC
DO $r$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['restaurant_order_counters','restaurant_orders','restaurant_order_items','restaurant_order_events'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['restaurant_orders','restaurant_order_items','restaurant_order_events'] LOOP
    EXECUTE format('GRANT SELECT ON public.%I TO authenticated', t);
    EXECUTE format($p$CREATE POLICY %I ON public.%I FOR SELECT TO authenticated
      USING (public.is_super_admin(auth.uid()) OR (public.company_module_enabled(company_id,'restaurant_orders')
             AND public.is_company_member(auth.uid(), company_id)))$p$, t || '_select', t);
  END LOOP;
END
$r$;

-- ---------------------------------------------------------------- quem pode operar
CREATE OR REPLACE FUNCTION public.restaurant_assert_operator(_company uuid)
RETURNS boolean  -- devolve true se gestor/owner/super admin
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Sessão inválida' USING ERRCODE = '42501'; END IF;
  IF _company IS NULL THEN RAISE EXCEPTION 'Empresa não indicada' USING ERRCODE = '22023'; END IF;
  IF public.is_super_admin(v_uid) THEN RETURN true; END IF;
  IF NOT public.company_module_enabled(_company, 'restaurant_orders') THEN
    RAISE EXCEPTION 'O módulo de pedidos do restaurante não está ativo nesta empresa' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.user_roles ur JOIN public.profiles p ON p.id = ur.user_id
    WHERE ur.user_id = v_uid AND ur.company_id = _company
      AND COALESCE(p.is_active, true) = true
      AND lower(COALESCE(p.status, 'ativo')) NOT IN ('inativo','inactive')
      AND (p.termination_date IS NULL OR p.termination_date > CURRENT_DATE)) THEN
    RAISE EXCEPTION 'Sem permissão nesta empresa' USING ERRCODE = '42501';
  END IF;
  RETURN public.is_company_manager(v_uid, _company);
END $$;

-- ---------------------------------------------------------------- criar pedido
-- _items: [{item_id, size_id?, half_item_id?, option_ids?: [uuid], quantity, notes?}]
-- _order: {channel, customer_name?, customer_phone?, delivery_address?, notes?, discount?, delivery_fee?}
-- _payment: null (a pagar) ou {method, amount}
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
      half_price_rule, created_by, idempotency_key)
    VALUES (_company_id, v_day, v_num, v_channel,
      left(NULLIF(btrim(_order->>'customer_name'), ''), 120), left(NULLIF(btrim(_order->>'customer_phone'), ''), 40),
      CASE WHEN v_channel = 'entrega' THEN left(NULLIF(btrim(_order->>'delivery_address'), ''), 300) END,
      left(NULLIF(btrim(_order->>'notes'), ''), 500),
      v_subtotal, v_discount, v_fee, v_total,
      CASE WHEN v_method IS NULL THEN 'a_pagar' ELSE 'pago' END, v_method, v_amount, v_change,
      CASE WHEN v_method IS NULL THEN NULL ELSE now() END,
      v_rule, v_uid, _idempotency_key)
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
          jsonb_build_object('total', v_total, 'channel', v_channel, 'payment', COALESCE(v_method, 'a_pagar')));

  RETURN jsonb_build_object('success', true, 'idempotent_replay', false, 'order_id', v_order, 'number', v_num,
                            'total', v_total, 'change', v_change);
END $$;

-- ---------------------------------------------------------------- avançar estado
CREATE OR REPLACE FUNCTION public.restaurant_order_set_status(_order_id uuid, _status text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_o public.restaurant_orders%ROWTYPE; v_next text;
BEGIN
  SELECT * INTO v_o FROM public.restaurant_orders WHERE id = _order_id FOR UPDATE;
  IF v_o.id IS NULL THEN RAISE EXCEPTION 'Pedido não encontrado' USING ERRCODE = '22023'; END IF;
  PERFORM public.restaurant_assert_operator(v_o.company_id);
  v_next := CASE v_o.status
    WHEN 'novo' THEN 'em_preparo'
    WHEN 'em_preparo' THEN 'pronto'
    WHEN 'pronto' THEN CASE WHEN v_o.channel = 'entrega' THEN 'saiu' ELSE 'entregue' END
    WHEN 'saiu' THEN 'entregue'
    ELSE NULL END;
  IF v_o.status = _status THEN
    RETURN jsonb_build_object('success', true, 'unchanged', true, 'status', v_o.status);
  END IF;
  IF v_next IS NULL OR _status IS DISTINCT FROM v_next THEN
    RAISE EXCEPTION 'Não é possível passar de % para %', v_o.status, COALESCE(_status, '?') USING ERRCODE = '22023';
  END IF;
  IF _status = 'entregue' AND v_o.payment_status <> 'pago' THEN
    RAISE EXCEPTION 'Registe o pagamento antes de marcar como entregue' USING ERRCODE = '22023';
  END IF;
  UPDATE public.restaurant_orders SET status = _status WHERE id = _order_id;
  INSERT INTO public.restaurant_order_events (company_id, order_id, kind, from_status, to_status, user_id)
  VALUES (v_o.company_id, _order_id, 'estado', v_o.status, _status, auth.uid());
  RETURN jsonb_build_object('success', true, 'status', _status);
END $$;

-- ---------------------------------------------------------------- registar pagamento (pedido "a pagar")
CREATE OR REPLACE FUNCTION public.restaurant_order_pay(_order_id uuid, _payment jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_o public.restaurant_orders%ROWTYPE; v_method text := _payment->>'method'; v_amount numeric(12,2);
BEGIN
  SELECT * INTO v_o FROM public.restaurant_orders WHERE id = _order_id FOR UPDATE;
  IF v_o.id IS NULL THEN RAISE EXCEPTION 'Pedido não encontrado' USING ERRCODE = '22023'; END IF;
  PERFORM public.restaurant_assert_operator(v_o.company_id);
  IF v_o.status = 'cancelado' THEN RAISE EXCEPTION 'Pedido cancelado' USING ERRCODE = '22023'; END IF;
  IF v_o.payment_status = 'pago' THEN
    RETURN jsonb_build_object('success', true, 'unchanged', true);
  END IF;
  v_amount := round(NULLIF(_payment->>'amount','')::numeric, 2);
  IF v_method IS NULL OR v_method NOT IN ('dinheiro','cartao','mbway','multibanco','pix','transferencia','outro') THEN
    RAISE EXCEPTION 'Forma de pagamento inválida' USING ERRCODE = '22023';
  END IF;
  IF v_amount IS NULL OR v_amount < v_o.total THEN
    RAISE EXCEPTION 'Valor recebido inferior ao total (%)', v_o.total USING ERRCODE = '22023';
  END IF;
  IF v_method <> 'dinheiro' AND v_amount <> v_o.total THEN RAISE EXCEPTION 'Só há troco em dinheiro' USING ERRCODE = '22023'; END IF;
  UPDATE public.restaurant_orders
     SET payment_status = 'pago', payment_method = v_method, paid_amount = v_amount, change_amount = v_amount - v_o.total, paid_at = now()
   WHERE id = _order_id;
  INSERT INTO public.restaurant_order_events (company_id, order_id, kind, user_id, details)
  VALUES (v_o.company_id, _order_id, 'pago', auth.uid(), jsonb_build_object('method', v_method, 'amount', v_amount));
  RETURN jsonb_build_object('success', true, 'change', v_amount - v_o.total);
END $$;

-- ---------------------------------------------------------------- cancelar
CREATE OR REPLACE FUNCTION public.restaurant_order_cancel(_order_id uuid, _reason text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_o public.restaurant_orders%ROWTYPE; v_mgr boolean;
BEGIN
  SELECT * INTO v_o FROM public.restaurant_orders WHERE id = _order_id FOR UPDATE;
  IF v_o.id IS NULL THEN RAISE EXCEPTION 'Pedido não encontrado' USING ERRCODE = '22023'; END IF;
  v_mgr := public.restaurant_assert_operator(v_o.company_id);
  IF v_o.status = 'cancelado' THEN RETURN jsonb_build_object('success', true, 'unchanged', true); END IF;
  IF v_o.status = 'entregue' THEN RAISE EXCEPTION 'Pedido já entregue não pode ser cancelado' USING ERRCODE = '22023'; END IF;
  IF NOT v_mgr AND NOT (v_o.status = 'novo' AND v_o.created_by = auth.uid()) THEN
    RAISE EXCEPTION 'Só um gestor pode cancelar este pedido' USING ERRCODE = '42501';
  END IF;
  IF NULLIF(btrim(_reason), '') IS NULL OR length(_reason) > 300 THEN
    RAISE EXCEPTION 'Indique o motivo do cancelamento' USING ERRCODE = '22023';
  END IF;
  UPDATE public.restaurant_orders
     SET status = 'cancelado', cancelled_at = now(), cancelled_by = auth.uid(), cancel_reason = btrim(_reason)
   WHERE id = _order_id;
  INSERT INTO public.restaurant_order_events (company_id, order_id, kind, from_status, to_status, user_id, details)
  VALUES (v_o.company_id, _order_id, 'cancelado', v_o.status, 'cancelado', auth.uid(),
          jsonb_build_object('reason', btrim(_reason), 'was_paid', v_o.payment_status = 'pago'));
  RETURN jsonb_build_object('success', true, 'was_paid', v_o.payment_status = 'pago');
END $$;

REVOKE ALL ON FUNCTION public.restaurant_assert_operator(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.restaurant_order_create(uuid, jsonb, jsonb, jsonb, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.restaurant_order_set_status(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.restaurant_order_pay(uuid, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.restaurant_order_cancel(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.restaurant_order_create(uuid, jsonb, jsonb, jsonb, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.restaurant_order_set_status(uuid, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.restaurant_order_pay(uuid, jsonb) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.restaurant_order_cancel(uuid, text) TO authenticated, service_role;

COMMIT;

-- Verificação (só leitura)
SELECT jsonb_build_object(
  'tabelas', (SELECT count(*) FROM pg_tables WHERE schemaname = 'public' AND tablename LIKE 'restaurant\_order%'),
  'funcoes', (SELECT count(*) FROM pg_proc WHERE pronamespace = 'public'::regnamespace AND proname LIKE 'restaurant\_order\_%'),
  'politicas', (SELECT count(*) FROM pg_policies WHERE schemaname = 'public' AND tablename LIKE 'restaurant\_order%')
) AS resultado;
