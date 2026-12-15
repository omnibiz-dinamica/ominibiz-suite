/** OmniBiz · nome do ficheiro para downloads (15/12/2026). Sem dependências. */
/** Nome seguro para o ficheiro, sempre com a extensão do ficheiro guardado. */
export function downloadFileName(storagePath: string, preferred?: string | null, suffix = ""): string {
  const base = storagePath.split("/").pop() ?? "documento";
  const dot = base.lastIndexOf(".");
  const ext = dot > 0 ? base.slice(dot).toLowerCase() : "";
  let name = (preferred ?? "").trim() || base;
  // Tira a extensão do nome preferido (vai a do ficheiro guardado).
  const pdot = name.lastIndexOf(".");
  if (pdot > 0 && name.length - pdot <= 6) name = name.slice(0, pdot);
  if (ext) name = name.replace(new RegExp(`\\${ext}(?= - )`, "i"), "");
  name = name.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "_").replace(/\s+/g, " ").trim().slice(0, 120) || "documento";
  return `${name}${suffix}${ext}`;
}
