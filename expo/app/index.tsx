import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/ui/Text";
import { space } from "@/lib/theme";

// Ecrã de arranque provisório: o início de sessão e as quatro abas entram no passo seguinte.
export default function LaunchScreen() {
  const insets = useSafeAreaInsets();
  return (
    <View
      className="flex-1 justify-between bg-background px-margin"
      style={{ paddingTop: insets.top + space.hero, paddingBottom: insets.bottom + space.group }}
    >
      <View className="gap-item">
        <View className="h-[6px] w-[56px] rounded-full bg-primary" />
        <Text accessibilityRole="header" className="text-[34px] font-bold leading-[40px] tracking-tight text-foreground">
          OmniBiz
        </Text>
        <Text className="text-[17px] leading-[22px] text-muted-foreground">
          Ponto, tarefas, notificações e recibos no telemóvel.
        </Text>
      </View>
      <Text className="text-[13px] leading-[18px] text-muted-foreground">Início de sessão em preparação.</Text>
    </View>
  );
}
