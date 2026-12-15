/**
 * OmniBiz · Baixar ficheiros do Storage como download (15/12/2026).
 *
 * Antes, "Baixar" abria o ficheiro numa nova janela (no telemóvel abria o
 * visualizador de PDF e era preciso escolher uma app para guardar). Agora o
 * link assinado leva `download`, e o Supabase responde com
 * Content-Disposition: attachment — o navegador guarda o ficheiro diretamente,
 * com o nome e o formato originais.
 */
import { supabase } from "@/integrations/supabase/client";

export { downloadFileName } from "@/lib/download-name";

/** Inicia o download de um ficheiro do Storage. Devolve false se falhar. */
export async function downloadFromStorage(bucket: string, path: string, fileName: string): Promise<boolean> {
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 120, { download: fileName });
  if (error || !data?.signedUrl) return false;
  const a = document.createElement("a");
  a.href = data.signedUrl;
  a.download = fileName;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  return true;
}
