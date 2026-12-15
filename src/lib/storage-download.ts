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

/** Clica num link temporário para guardar o ficheiro. */
function clickDownload(href: string, fileName: string) {
  const a = document.createElement("a");
  a.href = href;
  a.download = fileName;
  a.rel = "noopener";
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/**
 * Inicia o download de um ficheiro do Storage. Devolve false se falhar.
 *
 * 1) Descarrega os bytes (Storage .download) e guarda-os com um link local
 *    (blob) com `download` — funciona no Chrome do telemóvel e no sistema
 *    instalado como app, sem abrir o visualizador.
 * 2) Se isso falhar, usa o link assinado com `download` (Content-Disposition:
 *    attachment).
 */
export async function downloadFromStorage(bucket: string, path: string, fileName: string): Promise<boolean> {
  try {
    const { data, error } = await supabase.storage.from(bucket).download(path);
    if (!error && data) {
      const url = URL.createObjectURL(data);
      clickDownload(url, fileName);
      // Dá tempo ao navegador de começar a guardar antes de libertar o blob.
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      return true;
    }
  } catch {
    // segue para o link assinado
  }
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 120, { download: fileName });
  if (error || !data?.signedUrl) return false;
  clickDownload(data.signedUrl, fileName);
  return true;
}
