import { FlatList, RefreshControl, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { EmptyLine, LoadFailed, RowsSkeleton, Separator } from "@/components/app/states";
import { Text } from "@/components/ui/Text";
import { listMyDocuments, type ListMyDocumentsOutput } from "@/lib/api.gen";
import { formatDayKey } from "@/lib/format";
import { readable } from "@/lib/layout";
import { space } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

export default function DocumentsScreen() {
  const insets = useSafeAreaInsets();
  const load = useLoad<ListMyDocumentsOutput>(() => listMyDocuments());
  const data = load.data;
  const today = new Date().toISOString().slice(0, 10);

  return (
    <FlatList
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      data={data?.documents ?? []}
      keyExtractor={(item) => item.id}
      ItemSeparatorComponent={Separator}
      refreshControl={<RefreshControl refreshing={load.refreshing} onRefresh={load.refresh} />}
      contentContainerStyle={{ ...readable, paddingHorizontal: space.margin, paddingTop: space.stack, paddingBottom: insets.bottom + space.group }}
      ListHeaderComponent={
        <View>
          {load.loading && !data ? <RowsSkeleton /> : null}
          {load.failed ? <LoadFailed what="os documentos" onRetry={load.reload} /> : null}
        </View>
      }
      ListEmptyComponent={data ? <EmptyLine>Ainda não tem documentos registados. Os que a empresa registar aparecem aqui.</EmptyLine> : undefined}
      renderItem={({ item }) => {
        const expired = !!item.validUntil && item.validUntil < today;
        return (
          <View className="min-h-[64px] justify-center gap-inline py-item">
            <Text className="text-[17px] leading-[22px] text-foreground" numberOfLines={2}>
              {item.label ?? item.type}
            </Text>
            {item.number ? <Text className="text-[15px] leading-[20px] text-muted-foreground">N.º {item.number}</Text> : null}
            {item.validUntil ? (
              <Text className={expired ? "text-[15px] leading-[20px] text-destructive" : "text-[15px] leading-[20px] text-muted-foreground"}>
                {expired ? "Caducou a " : "Válido até "}
                {formatDayKey(item.validUntil, false)} {item.validUntil.slice(0, 4)}
              </Text>
            ) : null}
          </View>
        );
      }}
    />
  );
}
