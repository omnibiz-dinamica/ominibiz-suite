/**
 * 15/12/2026 — A opção "relatório de entrega" só aparece nos formulários
 * depois de o SQL (relatorio_entrega_20261215_aplicar.sql) estar aplicado,
 * para nunca mandar uma coluna que o banco ainda não tem.
 */
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export function useDeliveryFeatureAvailable(): boolean {
  const { data } = useQuery({
    queryKey: ["delivery-feature-available"],
    staleTime: 10 * 60 * 1000,
    queryFn: async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { error } = await (supabase.from("clients" as never) as any).select("delivery_report_required").limit(1);
      return !error;
    },
  });
  return data === true;
}
