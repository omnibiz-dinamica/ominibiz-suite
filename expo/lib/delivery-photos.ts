import { requireOptionalNativeModule } from "expo";
import { Platform } from "react-native";

import { addDeliveryPhoto, createDeliveryPhotoUpload, type GetDeliveryReportOutput } from "@/lib/api.gen";

export type PhotoSource = "camera" | "library";
export type PhotoKind = "antes" | "depois";

export type PickResult =
  | { ok: true; uri: string }
  | { ok: false; reason: "cancelled" | "denied" | "unavailable" | "format" };

const available = Platform.OS === "web" || !!requireOptionalNativeModule("ExponentImagePicker");

/** Abre a câmara ou a galeria; a permissão da câmara é pedida só aqui, quando a pessoa toca em "Tirar foto". */
export async function pickPhoto(source: PhotoSource): Promise<PickResult> {
  if (!available) return { ok: false, reason: "unavailable" };
  try {
    const ImagePicker = await import("expo-image-picker");
    const options = { mediaTypes: ["images" as const], quality: 0.6, allowsMultipleSelection: false };
    if (source === "camera") {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) return { ok: false, reason: "denied" };
    }
    const result = source === "camera" ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
    const asset = result.canceled ? undefined : result.assets[0];
    if (!asset) return { ok: false, reason: "cancelled" };
    // O relatório em PDF do site só lê JPEG.
    if (asset.mimeType && asset.mimeType !== "image/jpeg") return { ok: false, reason: "format" };
    return { ok: true, uri: asset.uri };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

/** Envia a foto para a pasta da tarefa e junta-a ao rascunho; devolve o relatório atualizado. */
export async function uploadDeliveryPhoto(taskId: string, kind: PhotoKind, uri: string): Promise<GetDeliveryReportOutput> {
  const { path, uploadUrl } = await createDeliveryPhotoUpload({ taskId, kind });
  const file = await fetch(uri);
  const blob = await file.blob();
  // Ligação assinada do armazenamento de ficheiros: recebe o ficheiro diretamente, sem passar pela API da app.
  const sent = await fetch(uploadUrl, { method: "PUT", headers: { "content-type": "image/jpeg", "x-upsert": "false" }, body: blob });
  if (!sent.ok) throw new Error("upload failed");
  return addDeliveryPhoto({ taskId, kind, path });
}
