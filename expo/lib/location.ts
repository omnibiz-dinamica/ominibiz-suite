import { requireOptionalNativeModule } from "expo";
import { Platform } from "react-native";

export interface PositionReading {
  gpsStatus: "ok" | "denied" | "timeout" | "no_location";
  lat: number | null;
  lng: number | null;
  accuracyM: number | null;
  capturedAt: string | null;
}

const NONE = { lat: null, lng: null, accuracyM: null, capturedAt: null };
const TIMEOUT_MS = 12_000;

// Numa app instalada antes de a localização entrar, o módulo ainda não existe: lê-se só se estiver presente.
const available = Platform.OS === "web" || !!requireOptionalNativeModule("ExpoLocation");

/** Uma leitura de localização, pedida só no momento em que se bate o ponto. Nunca lança erro. */
export async function readPosition(): Promise<PositionReading> {
  if (!available) return { gpsStatus: "no_location", ...NONE };
  try {
    const Location = await import("expo-location");
    const permission = await Location.requestForegroundPermissionsAsync();
    if (!permission.granted) return { gpsStatus: "denied", ...NONE };
    const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), TIMEOUT_MS));
    const position = await Promise.race([Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }), timeout]);
    if (!position) return { gpsStatus: "timeout", ...NONE };
    return {
      gpsStatus: "ok",
      lat: position.coords.latitude,
      lng: position.coords.longitude,
      accuracyM: position.coords.accuracy ?? null,
      capturedAt: new Date(position.timestamp).toISOString(),
    };
  } catch {
    return { gpsStatus: "no_location", ...NONE };
  }
}
