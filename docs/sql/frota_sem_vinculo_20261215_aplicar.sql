-- ============================================================================
-- OmniBiz · 15/12/2026 — Frota sem vínculo obrigatório
--
-- Pedido do Eduardo: o veículo não precisa de estar associado a um funcionário.
-- Quando o funcionário abre a Frota, escolhe o carro em que está nesse momento.
--
-- O que muda (só Frota):
--  1) Funcionários passam a VER os veículos ATIVOS da sua própria empresa
--     (continua a ver também os que lhe estão associados, como antes).
--  2) Funcionários podem REGISTAR abastecimento em qualquer veículo ativo da sua
--     empresa (ou num associado), sempre em seu próprio nome (driver_id = ele),
--     na empresa do veículo, e com cartão (se houver) da mesma empresa.
--  3) Os km e a foto da matrícula do veículo passam a ser atualizados pelo banco
--     a partir do abastecimento (trigger), sem dar ao funcionário permissão para
--     editar veículos.
--
-- O que NÃO muda: gestão (managers/super admin), cartões, associações, fotos
-- (storage), histórico (o funcionário continua a ver só os seus abastecimentos).
--
-- Estado verificado em 15/12/2026: 0 veículos e 0 associações no banco.
-- Desfazer: frota_sem_vinculo_20261215_desfazer.sql
-- ============================================================================
BEGIN;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'vehicles'
             AND policyname = 'employees view active company vehicles') THEN
    RAISE EXCEPTION 'PARAR: este SQL já foi aplicado.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'fuel_records'
                 AND policyname = 'drivers insert fuel for assigned vehicles') THEN
    RAISE EXCEPTION 'PARAR: a política "drivers insert fuel for assigned vehicles" não existe — o banco não está como esperado.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'vehicles'
                 AND policyname = 'employees view assigned vehicles') THEN
    RAISE EXCEPTION 'PARAR: a política "employees view assigned vehicles" não existe — o banco não está como esperado.';
  END IF;
  IF to_regprocedure('public.is_company_member(uuid,uuid)') IS NULL THEN
    RAISE EXCEPTION 'PARAR: falta a função public.is_company_member(uuid, uuid).';
  END IF;
END $$;

-- 1) Ver os veículos ativos da própria empresa.
CREATE POLICY "employees view active company vehicles" ON public.vehicles
  FOR SELECT TO authenticated
  USING (status = 'ativo' AND public.is_company_member(auth.uid(), company_id));

-- 2) Registar abastecimento num veículo ativo da empresa (ou associado).
DROP POLICY "drivers insert fuel for assigned vehicles" ON public.fuel_records;
CREATE POLICY "drivers insert fuel for company vehicles" ON public.fuel_records
  FOR INSERT TO authenticated
  WITH CHECK (
    driver_id = auth.uid()
    AND public.is_company_member(auth.uid(), company_id)
    AND EXISTS (
      SELECT 1 FROM public.vehicles v
      WHERE v.id = fuel_records.vehicle_id
        AND v.company_id = fuel_records.company_id
        AND (
          v.status = 'ativo'
          OR EXISTS (SELECT 1 FROM public.vehicle_assignments va
                     WHERE va.vehicle_id = v.id AND va.user_id = auth.uid())
        )
    )
    AND (
      fuel_records.card_id IS NULL
      OR EXISTS (SELECT 1 FROM public.fuel_cards c
                 WHERE c.id = fuel_records.card_id AND c.company_id = fuel_records.company_id)
    )
  );

-- 3) Km e foto da matrícula do veículo a partir do abastecimento.
CREATE OR REPLACE FUNCTION public.fuel_record_sync_vehicle()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
BEGIN
  UPDATE public.vehicles v
     SET current_km = NEW.km,
         plate_photo_path = COALESCE(v.plate_photo_path, NEW.plate_photo_path)
   WHERE v.id = NEW.vehicle_id
     AND v.company_id = NEW.company_id;
  RETURN NEW;
END;
$fn$;

REVOKE ALL ON FUNCTION public.fuel_record_sync_vehicle() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER trg_fuel_record_sync_vehicle
  AFTER INSERT ON public.fuel_records
  FOR EACH ROW EXECUTE FUNCTION public.fuel_record_sync_vehicle();

COMMIT;

SELECT jsonb_build_object(
  'ver_veiculos_ativos', EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'vehicles'
                                 AND policyname = 'employees view active company vehicles'),
  'abastecer_veiculos_empresa', EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'fuel_records'
                                        AND policyname = 'drivers insert fuel for company vehicles'),
  'politica_antiga_removida', NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'fuel_records'
                                          AND policyname = 'drivers insert fuel for assigned vehicles'),
  'trigger_km', EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_fuel_record_sync_vehicle')
) AS resultado;
