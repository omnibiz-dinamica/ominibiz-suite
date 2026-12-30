import * as WebBrowser from "expo-web-browser";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { FlatList, Pressable, RefreshControl, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { EmptyLine, LoadFailed, RowsSkeleton, Separator } from "@/components/app/states";
import { Text } from "@/components/ui/Text";
import { getPayslipLink, listPayslips, type ListPayslipsOutput } from "@/lib/api.gen";
import { formatMoney, formatPeriod } from "@/lib/format";
import { readable } from "@/lib/layout";
import { symbolProps } from "@/lib/symbols";
import { space, useThemeColors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

export default function PayslipsScreen() {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const load = useLoad<ListPayslipsOutput>(() => listPayslips());
  const data = load.data;
  const [opening, setOpening] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  async function open(id: string) {
    if (opening) return;
    setOpening(id);
    setProblem(null);
    try {
      const link = await getPayslipLink({ id });
      await WebBrowser.openBrowserAsync(link.url);
    } catch {
      setProblem("Não foi possível abrir o recibo. Tente de novo.");
    } finally {
      setOpening(null);
    }
  }

  return (
    <FlatList
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      data={data?.payslips ?? []}
      keyExtractor={(item) => item.id}
      ItemSeparatorComponent={Separator}
      refreshControl={<RefreshControl refreshing={load.refreshing} onRefresh={load.refresh} />}
      contentContainerStyle={{ ...readable, paddingHorizontal: space.margin, paddingTop: space.stack, paddingBottom: insets.bottom + space.group }}
      ListHeaderComponent={
        <View>
          {load.loading && !data ? <RowsSkeleton /> : null}
          {load.failed ? <LoadFailed what="os recibos" onRetry={load.reload} /> : null}
          {problem ? (
            <Text accessibilityRole="alert" className="py-stack text-[15px] leading-[20px] text-destructive">
              {problem}
            </Text>
          ) : null}
        </View>
      }
      ListEmptyComponent={data ? <EmptyLine>Ainda não tem recibos. Quando a empresa os enviar, aparecem aqui.</EmptyLine> : undefined}
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Abrir recibo ${formatPeriod(item.year, item.month) || item.fileName}`}
          onPress={() => open(item.id)}
          className="min-h-[64px] flex-row items-center gap-item py-item active:opacity-70"
        >
          <View className="flex-1 gap-inline">
            <Text className="text-[17px] leading-[22px] text-foreground" numberOfLines={1}>
              {formatPeriod(item.year, item.month) || item.fileName}
            </Text>
            <Text className="text-[15px] leading-[20px] text-muted-foreground" numberOfLines={1}>
              {opening === item.id ? "A abrir…" : item.netAmount != null ? `Líquido ${formatMoney(item.netAmount)}` : item.fileName}
            </Text>
          </View>
          <SymbolView {...symbolProps("doc.text")} size={20} tintColor={colors.mutedForeground} />
        </Pressable>
      )}
    />
  );
}
