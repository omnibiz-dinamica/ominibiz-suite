-- ============================================================================
-- OmniBiz · 15/12/2026 — DESFAZER "Frota sem vínculo obrigatório"
-- Repõe exatamente as regras anteriores: o funcionário só vê e abastece os
-- veículos associados a ele. Os abastecimentos já registados ficam como estão.
-- ============================================================================
BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'fuel_records'
                 AND policyname = 'drivers insert fuel for company vehicles') THEN
    RAISE EXCEPTION 'PARAR: o SQL "frota_sem_vinculo" não está aplicado — nada a desfazer.';
  END IF;
END $$;

DROP TRIGGER IF EXISTS trg_fuel_record_sync_vehicle ON public.fuel_records;
DROP FUNCTION IF EXISTS public.fuel_record_sync_vehicle();

DROP POLICY IF EXISTS "employees view active company vehicles" ON public.vehicles;

DROP POLICY "drivers insert fuel for company vehicles" ON public.fuel_records;
CREATE POLICY "drivers insert fuel for assigned vehicles" ON public.fuel_records
  FOR INSERT TO authenticated
  WITH CHECK (
    driver_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.vehicle_assignments va
      WHERE va.vehicle_id = fuel_records.vehicle_id AND va.user_id = auth.uid()
    )
  );

COMMIT;

SELECT 'desfeito' AS resultado;
