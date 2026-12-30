import { router } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, View } from "react-native";

import { EmptyLine, LoadFailed, RowsSkeleton, ScreenTitle, Separator } from "@/components/app/states";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useAccount } from "@/lib/account";
import { listNotifications, markNotificationsRead, type ListNotificationsOutput } from "@/lib/api.gen";
import { formatWhen } from "@/lib/format";
import { readable } from "@/lib/layout";
import { useTabInsets } from "@/lib/tab-insets";
import { space } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

type Item = ListNotificationsOutput["notifications"][number];

export default function NotificationsScreen() {
  const insets = useTabInsets();
  const { timeZone } = useAccount();
  const load = useLoad<ListNotificationsOutput>(() => listNotifications());
  const data = load.data;
  const [loadingMore, setLoadingMore] = useState(false);

  async function more() {
    if (!data?.nextBefore || loadingMore) return;
    setLoadingMore(true);
    try {
      const next = await listNotifications({ before: data.nextBefore });
      const known = new Set(data.notifications.map((n) => n.id));
      load.setData({
        notifications: [...data.notifications, ...next.notifications.filter((n) => !known.has(n.id))],
        unreadCount: next.unreadCount,
        nextBefore: next.nextBefore,
      });
    } catch {
      // Fica a lista que já está no ecrã; o próximo deslize tenta outra vez.
    } finally {
      setLoadingMore(false);
    }
  }

  function open(item: Item) {
    if (data && !item.readAt) {
      // Marca-se já no ecrã; o servidor confirma a seguir.
      const now = new Date().toISOString();
      load.setData({
        ...data,
        unreadCount: Math.max(0, data.unreadCount - 1),
        notifications: data.notifications.map((n) => (n.id === item.id ? { ...n, readAt: now } : n)),
      });
      markNotificationsRead({ id: item.id }).catch(() => load.reload());
    }
    if (item.taskId) router.push({ pathname: "/task/[id]", params: { id: item.taskId } });
  }

  function readAll() {
    if (!data) return;
    const now = new Date().toISOString();
    load.setData({ ...data, unreadCount: 0, notifications: data.notifications.map((n) => (n.readAt ? n : { ...n, readAt: now })) });
    markNotificationsRead({ all: true }).catch(() => load.reload());
  }

  return (
    <FlatList
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      data={data?.notifications ?? []}
      keyExtractor={(item) => item.id}
      ItemSeparatorComponent={Separator}
      onEndReached={more}
      onEndReachedThreshold={0.4}
      refreshControl={<RefreshControl refreshing={load.refreshing} onRefresh={load.refresh} />}
      contentContainerStyle={{ ...readable, paddingHorizontal: space.margin, paddingTop: insets.top, paddingBottom: insets.bottom + space.group }}
      ListHeaderComponent={
        <View>
          <ScreenTitle detail={data ? (data.unreadCount > 0 ? `${data.unreadCount} por ler` : "Tudo lido") : undefined}>Notificações</ScreenTitle>
          {data && data.unreadCount > 0 ? (
            <View className="items-start pb-item">
              <Button variant="tinted" onPress={readAll}>
                Marcar todas como lidas
              </Button>
            </View>
          ) : null}
          {load.loading && !data ? <RowsSkeleton /> : null}
          {load.failed ? <LoadFailed what="as notificações" onRetry={load.reload} /> : null}
        </View>
      }
      ListEmptyComponent={data ? <EmptyLine>Ainda não tem notificações. Os avisos da sua empresa aparecem aqui.</EmptyLine> : undefined}
      ListFooterComponent={loadingMore ? <ActivityIndicator className="py-inset" /> : undefined}
      renderItem={({ item }) => {
        const unread = !item.readAt;
        return (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${unread ? "Por ler. " : ""}${item.title}`}
            onPress={() => open(item)}
            className="min-h-[64px] flex-row gap-item py-item active:opacity-70"
          >
            <View className={unread ? "mt-[7px] h-[10px] w-[10px] rounded-full bg-primary" : "mt-[7px] h-[10px] w-[10px]"} />
            <View className="flex-1 gap-inline">
              <Text className={unread ? "text-[17px] font-semibold leading-[22px] text-foreground" : "text-[17px] leading-[22px] text-foreground"}>
                {item.title}
              </Text>
              {item.body ? (
                <Text className="text-[15px] leading-[20px] text-muted-foreground" numberOfLines={3}>
                  {item.body}
                </Text>
              ) : null}
              <Text className="text-[13px] leading-[18px] text-muted-foreground">{formatWhen(item.createdAt, timeZone)}</Text>
            </View>
          </Pressable>
        );
      }}
    />
  );
}
