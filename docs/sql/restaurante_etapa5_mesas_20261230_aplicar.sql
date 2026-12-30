-- =====================================================================
-- OmniBiz · 30/12/2026 — Restaurante & Delivery · ETAPA 5: MESAS
--
-- * Mesas (nome, lugares, zona da sala) e contas de mesa (abrir / fechar).
-- * Cada ronda é um pedido normal (canal "mesa") ligado à conta: vai à Cozinha
--   e a Pedidos como os outros; serve-se antes de pagar.
-- * Fechar conta: soma as rondas por pagar, aceita vários pagamentos (dividir
--   por pessoas, dinheiro + cartão) com troco só em dinheiro; só fecha quando
--   tudo foi servido ou cancelado. Tudo validado no banco.
--
-- Acrescenta tabelas/colunas restaurant_* e SUBSTITUI restaurant_order_create
-- e restaurant_order_set_status (cópias em _omnibiz_fn_backup, tag
-- restaurante_etapa5_20261230). Lojas e outros módulos não mudam.
-- Desfazer: restaurante_etapa5_mesas_20261230_desfazer.sql
-- =====================================================================
BEGIN;

DO $g$
BEGIN
  IF to_regclass('public.restaurant_delivery_zones') IS NULL THEN
    RAISE EXCEPTION 'PARAR: falta a Etapa 4 (Zonas e entregadores). Nada foi alterado.';
  END IF;
  IF to_regclass('public.restaurant_tables') IS NOT NULL THEN
    RAISE EXCEPTION 'PARAR: a Etapa 5 do Restaurante já foi aplicada. Nada foi alterado.';
  END IF;
  IF (SELECT md5(prosrc) FROM pg_proc WHERE oid = 'public.restaurant_order_create(uuid,jsonb,jsonb,jsonb,text)'::regprocedure)
     <> 'f17e5efc864404255ce26feb058afead' THEN
    RAISE EXCEPTION 'PARAR: restaurant_order_create não é a versão da Etapa 4. Nada foi alterado.';
  END IF;
  IF (SELECT md5(prosrc) FROM pg_proc WHERE oid = 'public.restaurant_order_set_status(uuid,text)'::regprocedure)
     <> 'b53fac5fd1a26edd30f062c13b0bba3b' THEN
    RAISE EXCEPTION 'PARAR: restaurant_order_set_status não é a versão da Etapa 2. Nada foi alterado.';
  END IF;
END
$g$;

INSERT INTO public._omnibiz_fn_backup (tag, fn, def, def_md5)
SELECT 'restaurante_etapa5_20261230_' || x.k, x.f, d, md5(d)
  FROM (VALUES ('create', 'restaurant_order_create(uuid,jsonb,jsonb,jsonb,text)'),
               ('status', 'restaurant_order_set_status(uuid,text)')) AS x(k, f),
       LATERAL (SELECT pg_get_functiondef(('public.' || x.f)::regprocedure) AS d) y;

-- ---------------------------------------------------------------- mesas
CREATE TABLE public.restaurant_tables (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 40),
  seats integer CHECK (seats IS NULL OR seats BETWEEN 1 AND 99),
  area text CHECK (area IS NULL OR length(area) <= 40),
  sort_order integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX uq_restaurant_tables_company_name ON public.restaurant_tables(company_id, lower(btrim(name)));
CREATE TRIGGER trg_restaurant_tables_updated BEFORE UPDATE ON public.restaurant_tables FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ---------------------------------------------------------------- contas de mesa
CREATE TABLE public.restaurant_table_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  table_id uuid NOT NULL REFERENCES public.restaurant_tables(id) ON DELETE RESTRICT,
  table_name text NOT NULL,
  guests integer CHECK (guests IS NULL OR guests BETWEEN 1 AND 99),
  customer_name text CHECK (customer_name IS NULL OR length(customer_name) <= 120),
  status text NOT NULL DEFAULT 'aberta' CHECK (status IN ('aberta','fechada')),
  opened_by uuid REFERENCES public.profiles(id) ON DELETE NO ACTION,
  opened_at timestamptz NOT NULL DEFAULT now(),
  closed_by uuid REFERENCES public.profiles(id) ON DELETE NO ACTION,
  closed_at timestamptz,
  total numeric(12,2),
  paid_total numeric(12,2),
  change_amount numeric(12,2),
  CONSTRAINT restaurant_sessions_closed_fields CHECK ((status = 'fechada') = (closed_at IS NOT NULL))
);
-- Uma conta aberta por mesa
CREATE UNIQUE INDEX uq_restaurant_sessions_open_table ON public.restaurant_table_sessions(table_id) WHERE status = 'aberta';
CREATE INDEX idx_restaurant_sessions_company ON public.restaurant_table_sessions(company_id, status, opened_at DESC);

CREATE TABLE public.restaurant_session_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  session_id uuid NOT NULL REFERENCES public.restaurant_table_sessions(id) ON DELETE CASCADE,
  method text NOT NULL CHECK (method IN ('dinheiro','cartao','mbway','multibanco','pix','transferencia','outro')),
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  created_by uuid REFERENCES public.profiles(id) ON DELETE NO ACTION,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_restaurant_session_payments ON public.restaurant_session_payments(session_id);

-- ---------------------------------------------------------------- pedidos: canal mesa
ALTER TABLE public.restaurant_orders DROP CONSTRAINT restaurant_orders_channel_check;
ALTER TABLE public.restaurant_orders ADD CONSTRAINT restaurant_orders_channel_check
  CHECK (channel IN ('balcao','levar','entrega','mesa'));
ALTER TABLE public.restaurant_orders
  ADD COLUMN table_session_id uuid REFERENCES public.restaurant_table_sessions(id) ON DELETE RESTRICT,
  ADD COLUMN table_name text,
  ADD CONSTRAINT restaurant_orders_table_only_mesa CHECK ((channel = 'mesa') = (table_session_id IS NOT NULL));
CREATE INDEX idx_restaurant_orders_session ON public.restaurant_orders(table_session_id) WHERE table_session_id IS NOT NULL;

-- ---------------------------------------------------------------- permissões
ALTER TABLE public.restaurant_tables ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.restaurant_tables TO authenticated;
GRANT ALL ON public.restaurant_tables TO service_role;
CREATE POLICY restaurant_tables_select ON public.restaurant_tables FOR SELECT TO authenticated
  USING (public.is_super_admin(auth.uid()) OR (public.company_module_enabled(company_id, 'restaurant_tables')
         AND public.is_company_member(auth.uid(), company_id)));
CREATE POLICY restaurant_tables_write ON public.restaurant_tables FOR ALL TO authenticated
  USING (public.is_super_admin(auth.uid()) OR (public.company_module_enabled(company_id, 'restaurant_tables')
         AND public.is_company_manager(auth.uid(), company_id)))
  WITH CHECK (public.is_super_admin(auth.uid()) OR (public.company_module_enabled(company_id, 'restaurant_tables')
         AND public.is_company_manager(auth.uid(), company_id)));

DO $r$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['restaurant_table_sessions','restaurant_session_payments'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('GRANT SELECT ON public.%I TO authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
    EXECUTE format($p$CREATE POLICY %I ON public.%I FOR SELECT TO authenticated
      USING (public.is_super_admin(auth.uid()) OR (public.company_module_enabled(company_id, 'restaurant_tables')
             AND public.is_company_member(auth.uid(), company_id)))$p$, t || '_select', t);
  END LOOP;
END
$r$;

-- ---------------------------------------------------------------- abrir mesa
CREATE OR REPLACE FUNCTION public.restaurant_table_open(_table_id uuid, _guests integer, _customer_name text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_t public.restaurant_tables%ROWTYPE; v_id uuid;
BEGIN
  SELECT * INTO v_t FROM public.restaurant_tables WHERE id = _table_id;
  IF v_t.id IS NULL THEN RAISE EXCEPTION 'Mesa não encontrada' USING ERRCODE = '22023'; END IF;
  PERFORM public.restaurant_assert_operator(v_t.company_id);
  IF NOT public.company_module_enabled(v_t.company_id, 'restaurant_tables') AND NOT public.is_super_admin(auth.uid()) THEN
    RAISE EXCEPTION 'O módulo de mesas não está ativo nesta empresa' USING ERRCODE = '42501';
  END IF;
  IF NOT v_t.active THEN RAISE EXCEPTION 'Mesa inativa' USING ERRCODE = '22023'; END IF;
  IF _guests IS NOT NULL AND (_guests < 1 OR _guests > 99) THEN RAISE EXCEPTION 'Número de pessoas inválido' USING ERRCODE = '22023'; END IF;
  SELECT id INTO v_id FROM public.restaurant_table_sessions WHERE table_id = _table_id AND status = 'aberta';
  IF v_id IS NOT NULL THEN
    RETURN jsonb_build_object('success', true, 'already_open', true, 'session_id', v_id);
  END IF;
  BEGIN
    INSERT INTO public.restaurant_table_sessions (company_id, table_id, table_name, guests, customer_name, opened_by)
    VALUES (v_t.company_id, v_t.id, v_t.name, _guests, left(NULLIF(btrim(_customer_name), ''), 120), auth.uid())
    RETURNING id INTO v_id;
  EXCEPTION WHEN unique_violation THEN
    -- dois empregados a abrir a mesma mesa ao mesmo tempo: fica a que entrou primeiro
    SELECT id INTO v_id FROM public.restaurant_table_sessions WHERE table_id = _table_id AND status = 'aberta';
    RETURN jsonb_build_object('success', true, 'already_open', true, 'session_id', v_id);
  END;
  RETURN jsonb_build_object('success', true, 'already_open', false, 'session_id', v_id);
END $$;

-- ---------------------------------------------------------------- fechar conta
-- _payments: [{method, amount}, ...] (vazio se não há nada a pagar)
CREATE OR REPLACE FUNCTION public.restaurant_table_close(_session_id uuid, _payments jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_s public.restaurant_table_sessions%ROWTYPE;
  v_total numeric(12,2); v_paid numeric(12,2) := 0; v_cash numeric(12,2) := 0; v_change numeric(12,2);
  v_main text; p jsonb; v_m text; v_a numeric(12,2); v_pending int;
BEGIN
  SELECT * INTO v_s FROM public.restaurant_table_sessions WHERE id = _session_id FOR UPDATE;
  IF v_s.id IS NULL THEN RAISE EXCEPTION 'Conta não encontrada' USING ERRCODE = '22023'; END IF;
  PERFORM public.restaurant_assert_operator(v_s.company_id);
  IF v_s.status = 'fechada' THEN
    RETURN jsonb_build_object('success', true, 'already_closed', true, 'total', v_s.total, 'change', v_s.change_amount);
  END IF;
  SELECT count(*) INTO v_pending FROM public.restaurant_orders
   WHERE table_session_id = _session_id AND status IN ('novo','em_preparo','pronto');
  IF v_pending > 0 THEN
    RAISE EXCEPTION 'Há % pedido(s) desta mesa por servir. Sirva ou cancele antes de fechar a conta.', v_pending USING ERRCODE = '22023';
  END IF;
  SELECT COALESCE(sum(total), 0) INTO v_total FROM public.restaurant_orders
   WHERE table_session_id = _session_id AND status <> 'cancelado' AND payment_status = 'a_pagar';

  IF _payments IS NOT NULL AND jsonb_typeof(_payments) <> 'array' THEN
    RAISE EXCEPTION 'Pagamentos inválidos' USING ERRCODE = '22023';
  END IF;
  IF jsonb_array_length(COALESCE(_payments, '[]'::jsonb)) > 20 THEN
    RAISE EXCEPTION 'Demasiados pagamentos' USING ERRCODE = '22023';
  END IF;
  FOR p IN SELECT * FROM jsonb_array_elements(COALESCE(_payments, '[]'::jsonb)) LOOP
    v_m := p->>'method';
    BEGIN v_a := round((p->>'amount')::numeric, 2); EXCEPTION WHEN others THEN v_a := NULL; END;
    IF v_m IS NULL OR v_m NOT IN ('dinheiro','cartao','mbway','multibanco','pix','transferencia','outro') THEN
      RAISE EXCEPTION 'Forma de pagamento inválida' USING ERRCODE = '22023';
    END IF;
    IF v_a IS NULL OR v_a <= 0 THEN RAISE EXCEPTION 'Valor de pagamento inválido' USING ERRCODE = '22023'; END IF;
    v_paid := v_paid + v_a;
    IF v_m = 'dinheiro' THEN v_cash := v_cash + v_a; END IF;
  END LOOP;
  IF v_paid < v_total THEN
    RAISE EXCEPTION 'Faltam % para fechar a conta (total %)', v_total - v_paid, v_total USING ERRCODE = '22023';
  END IF;
  v_change := v_paid - v_total;
  IF v_change > v_cash THEN
    RAISE EXCEPTION 'Só há troco em dinheiro: os outros pagamentos passam o total' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.restaurant_session_payments (company_id, session_id, method, amount, created_by)
  SELECT v_s.company_id, _session_id, x->>'method', round((x->>'amount')::numeric, 2), auth.uid()
    FROM jsonb_array_elements(COALESCE(_payments, '[]'::jsonb)) x;

  SELECT x->>'method' INTO v_main FROM jsonb_array_elements(COALESCE(_payments, '[]'::jsonb)) x
   ORDER BY (x->>'amount')::numeric DESC LIMIT 1;

  IF v_total > 0 THEN
    INSERT INTO public.restaurant_order_events (company_id, order_id, kind, user_id, details)
    SELECT company_id, id, 'pago', auth.uid(), jsonb_build_object('mesa', v_s.table_name, 'session_id', _session_id)
      FROM public.restaurant_orders
     WHERE table_session_id = _session_id AND status <> 'cancelado' AND payment_status = 'a_pagar';
    UPDATE public.restaurant_orders
       SET payment_status = 'pago', payment_method = COALESCE(v_main, 'outro'), paid_amount = total, change_amount = 0, paid_at = now()
     WHERE table_session_id = _session_id AND status <> 'cancelado' AND payment_status = 'a_pagar';
  END IF;

  UPDATE public.restaurant_table_sessions
     SET status = 'fechada', closed_at = now(), closed_by = auth.uid(), total = v_total, paid_total = v_paid, change_amount = v_change
   WHERE id = _session_id;
  RETURN jsonb_build_object('success', true, 'total', v_total, 'paid', v_paid, 'change', v_change);
END $$;

REVOKE ALL ON FUNCTION public.restaurant_table_open(uuid, integer, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.restaurant_table_close(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.restaurant_table_open(uuid, integer, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.restaurant_table_close(uuid, jsonb) TO authenticated, service_role;

-- ---------------------------------------------------------------- criar pedido (com mesa)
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
  v_session public.restaurant_table_sessions%ROWTYPE;
BEGIN
  v_mgr := public.restaurant_assert_operator(_company_id);

  IF _idempotency_key IS NULL OR length(_idempotency_key) < 8 OR length(_idempotency_key) > 100 THEN
    RAISE EXCEPTION 'Chave de gravação inválida' USING ERRCODE = '22023';
  END IF;
  SELECT id, number INTO v_existing FROM public.restaurant_orders WHERE company_id = _company_id AND idempotency_key = _idempotency_key;
  IF v_existing.id IS NOT NULL THEN
    RETURN jsonb_build_object('success', true, 'idempotent_replay', true, 'order_id', v_existing.id, 'number', v_existing.number);
  END IF;

  IF v_channel IS NULL OR v_channel NOT IN ('balcao','levar','entrega','mesa') THEN
    RAISE EXCEPTION 'Escolha balcão, para levar, entrega ou mesa' USING ERRCODE = '22023';
  END IF;
  -- Etapa 5: pedido de mesa pertence a uma conta aberta; paga-se ao fechar a conta
  IF v_channel = 'mesa' THEN
    SELECT * INTO v_session FROM public.restaurant_table_sessions
     WHERE id = NULLIF(_order->>'table_session_id', '')::uuid AND company_id = _company_id AND status = 'aberta';
    IF v_session.id IS NULL THEN
      RAISE EXCEPTION 'A mesa não está aberta (abra a mesa primeiro)' USING ERRCODE = '22023';
    END IF;
    IF _payment IS NOT NULL AND jsonb_typeof(_payment) = 'object' THEN
      RAISE EXCEPTION 'Na mesa paga-se ao fechar a conta' USING ERRCODE = '22023';
    END IF;
  ELSIF NULLIF(_order->>'table_session_id', '') IS NOT NULL THEN
    RAISE EXCEPTION 'Só pedidos de mesa têm conta de mesa' USING ERRCODE = '22023';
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
      half_price_rule, created_by, idempotency_key, zone_id, zone_name, delivery_postal_code, table_session_id, table_name)
    VALUES (_company_id, v_day, v_num, v_channel,
      left(NULLIF(btrim(_order->>'customer_name'), ''), 120), left(NULLIF(btrim(_order->>'customer_phone'), ''), 40),
      CASE WHEN v_channel = 'entrega' THEN left(NULLIF(btrim(_order->>'delivery_address'), ''), 300) END,
      left(NULLIF(btrim(_order->>'notes'), ''), 500),
      v_subtotal, v_discount, v_fee, v_total,
      CASE WHEN v_method IS NULL THEN 'a_pagar' ELSE 'pago' END, v_method, v_amount, v_change,
      CASE WHEN v_method IS NULL THEN NULL ELSE now() END,
      v_rule, v_uid, _idempotency_key, v_zone.id, v_zone.name,
      CASE WHEN v_channel = 'entrega' THEN v_postal END, v_session.id, v_session.table_name)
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

-- ---------------------------------------------------------------- avançar estado (mesa serve antes de pagar)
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
  -- Etapa 5: na mesa serve-se antes de pagar (a conta fecha-se no fim)
  IF _status = 'entregue' AND v_o.payment_status <> 'pago' AND v_o.channel <> 'mesa' THEN
    RAISE EXCEPTION 'Registe o pagamento antes de marcar como entregue' USING ERRCODE = '22023';
  END IF;
  UPDATE public.restaurant_orders SET status = _status WHERE id = _order_id;
  INSERT INTO public.restaurant_order_events (company_id, order_id, kind, from_status, to_status, user_id)
  VALUES (v_o.company_id, _order_id, 'estado', v_o.status, _status, auth.uid());
  RETURN jsonb_build_object('success', true, 'status', _status);
END $$;

COMMIT;

-- Verificação (só leitura)
SELECT jsonb_build_object(
  'mesas', to_regclass('public.restaurant_tables') IS NOT NULL,
  'contas', to_regclass('public.restaurant_table_sessions') IS NOT NULL,
  'pagamentos', to_regclass('public.restaurant_session_payments') IS NOT NULL,
  'criar_com_mesa', (SELECT prosrc LIKE '%restaurant_table_sessions%' FROM pg_proc WHERE proname = 'restaurant_order_create'),
  'estado_mesa', (SELECT prosrc LIKE '%channel <> ''mesa''%' FROM pg_proc WHERE proname = 'restaurant_order_set_status'),
  'copias', (SELECT count(*) FROM public._omnibiz_fn_backup WHERE tag LIKE 'restaurante_etapa5_20261230_%')
) AS resultado;
