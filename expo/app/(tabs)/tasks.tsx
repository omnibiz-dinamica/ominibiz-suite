import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { FlatList, Pressable, RefreshControl, View } from "react-native";

import { EmptyLine, LoadFailed, RowsSkeleton, ScreenTitle, Separator } from "@/components/app/states";
import { Text } from "@/components/ui/Text";
import { useAccount } from "@/lib/account";
import { listTasks, type ListTasksOutput } from "@/lib/api.gen";
import { formatDayKey, formatTimeRange, taskStatusLabel } from "@/lib/format";
import { readable } from "@/lib/layout";
import { symbolProps } from "@/lib/symbols";
import { useTabInsets } from "@/lib/tab-insets";
import { space, useThemeColors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

export default function TasksScreen() {
  const colors = useThemeColors();
  const insets = useTabInsets();
  const { timeZone } = useAccount();
  const load = useLoad<ListTasksOutput>(() => listTasks());
  const data = load.data;

  return (
    <FlatList
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      data={data?.tasks ?? []}
      keyExtractor={(task) => task.id}
      ItemSeparatorComponent={Separator}
      refreshControl={<RefreshControl refreshing={load.refreshing} onRefresh={load.refresh} />}
      contentContainerStyle={{ ...readable, paddingHorizontal: space.margin, paddingTop: insets.top, paddingBottom: insets.bottom + space.group }}
      ListHeaderComponent={
        <View>
          <ScreenTitle detail={data ? formatDayKey(data.date) : undefined}>Tarefas</ScreenTitle>
          {load.loading && !data ? <RowsSkeleton /> : null}
          {load.failed ? <LoadFailed what="as tarefas" onRetry={load.reload} /> : null}
        </View>
      }
      ListEmptyComponent={data ? <EmptyLine>Não tem tarefas para hoje. As que o gestor lhe atribuir aparecem aqui.</EmptyLine> : undefined}
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${item.title}, ${taskStatusLabel(item.status)}`}
          onPress={() => router.push({ pathname: "/task/[id]", params: { id: item.id } })}
          className="min-h-[64px] flex-row items-center gap-item py-item active:opacity-70"
        >
          <View className="flex-1 gap-inline">
            <Text className="text-[17px] font-semibold leading-[22px] text-foreground" numberOfLines={2}>
              {item.title}
            </Text>
            <Text className="text-[15px] leading-[20px] text-muted-foreground" numberOfLines={1}>
              {[formatTimeRange(item.scheduledFor, item.scheduledEnd, timeZone), item.clientName].filter(Boolean).join(" · ") || "Sem horário marcado"}
            </Text>
            <Text
              className={
                item.status === "em_andamento"
                  ? "text-[13px] font-semibold leading-[18px] text-secondary-foreground"
                  : "text-[13px] leading-[18px] text-muted-foreground"
              }
            >
              {taskStatusLabel(item.status)}
              {item.deliveryReportRequired && item.deliveryStatus !== "enviado" ? " · Relatório de entrega por enviar" : ""}
            </Text>
          </View>
          <SymbolView {...symbolProps("chevron.right")} size={16} tintColor={colors.mutedForeground} />
        </Pressable>
      )}
    />
  );
}
