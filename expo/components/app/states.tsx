import { View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";

/** Título grande de uma aba. */
export function ScreenTitle({ children, detail }: { children: string; detail?: string }) {
  return (
    <View className="gap-inline pb-inset pt-item">
      <Text accessibilityRole="header" className="text-[34px] font-bold leading-[41px] tracking-tight text-foreground">
        {children}
      </Text>
      {detail ? <Text className="text-[15px] leading-[20px] text-muted-foreground">{detail}</Text> : null}
    </View>
  );
}

export function SectionTitle({ children }: { children: string }) {
  return (
    <Text accessibilityRole="header" className="pb-item pt-group text-[22px] font-bold leading-[28px] text-foreground">
      {children}
    </Text>
  );
}

/** Linhas a carregar, com a forma das linhas que vêm. */
export function RowsSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <View accessibilityLabel="A carregar" className="gap-inset py-item">
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} className="gap-stack">
          <View className="h-[18px] w-3/5 rounded-full bg-muted" />
          <View className="h-[14px] w-2/5 rounded-full bg-muted" />
        </View>
      ))}
    </View>
  );
}

export function LoadFailed({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <View className="items-start gap-item py-inset">
      <Text className="text-[17px] leading-[22px] text-foreground">Não foi possível carregar {what}. Verifique a ligação à internet.</Text>
      <Button variant="tinted" onPress={onRetry}>
        Tentar de novo
      </Button>
    </View>
  );
}

/** Uma linha de lista vazia: o que vai aparecer aqui. */
export function EmptyLine({ children }: { children: string }) {
  return <Text className="py-inset text-[17px] leading-[22px] text-muted-foreground">{children}</Text>;
}

export function Separator() {
  return <View className="h-hairline bg-border" />;
}
