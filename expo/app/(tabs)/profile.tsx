import { router, type Href } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";

import { LoadFailed, RowsSkeleton, ScreenTitle, Separator } from "@/components/app/states";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useAccount } from "@/lib/account";
import { readable } from "@/lib/layout";
import { appVersion } from "@/lib/lovable-api";
import { signOut, useSession } from "@/lib/supabase-auth";
import { symbolProps } from "@/lib/symbols";
import { useTabInsets } from "@/lib/tab-insets";
import { space, useThemeColors } from "@/lib/theme";

const LINKS: { label: string; detail: string; href: Href }[] = [
  { label: "Recibos", detail: "Os seus recibos de vencimento", href: "/payslips" },
  { label: "Documentos", detail: "Documentos e datas de validade", href: "/documents" },
  { label: "Política de privacidade", detail: "Que dados a app trata", href: "/privacy-policy" },
];

function Fact({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value) return null;
  return (
    <View className="min-h-[52px] justify-center py-stack">
      <Text className="text-[13px] leading-[18px] text-muted-foreground">{label}</Text>
      <Text className="text-[17px] leading-[22px] text-foreground">{value}</Text>
    </View>
  );
}

export default function ProfileScreen() {
  const colors = useThemeColors();
  const insets = useTabInsets();
  const { me, reload } = useAccount();
  const { session } = useSession();
  const [leaving, setLeaving] = useState(false);
  const [retried, setRetried] = useState(false);

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ ...readable, paddingHorizontal: space.margin, paddingTop: insets.top, paddingBottom: insets.bottom + space.group }}
    >
      <ScreenTitle>Perfil</ScreenTitle>
      {me ? (
        <View>
          <Text className="text-[22px] font-bold leading-[28px] text-foreground">{me.fullName ?? "Sem nome"}</Text>
          <Text className="pb-item text-[17px] leading-[22px] text-muted-foreground">
            {[me.jobTitle, me.companyName].filter(Boolean).join(" · ") || "Sem empresa associada"}
          </Text>
          <Fact label="E-mail" value={session?.user.email} />
          <Fact label="Telefone" value={me.phone} />
        </View>
      ) : retried ? (
        <LoadFailed
          what="o perfil"
          onRetry={() => {
            void reload();
          }}
        />
      ) : (
        <Pressable
          onPress={() => {
            setRetried(true);
            void reload();
          }}
        >
          <RowsSkeleton rows={2} />
        </Pressable>
      )}

      <View className="pt-group">
        {LINKS.map((link, i) => (
          <View key={link.label}>
            {i > 0 ? <Separator /> : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={link.label}
              onPress={() => router.push(link.href)}
              className="min-h-[60px] flex-row items-center gap-item py-stack active:opacity-70"
            >
              <View className="flex-1">
                <Text className="text-[17px] leading-[22px] text-foreground">{link.label}</Text>
                <Text className="text-[15px] leading-[20px] text-muted-foreground">{link.detail}</Text>
              </View>
              <SymbolView {...symbolProps("chevron.right")} size={16} tintColor={colors.mutedForeground} />
            </Pressable>
          </View>
        ))}
      </View>

      <View className="gap-item pt-group">
        <Button
          variant="tinted"
          disabled={leaving}
          onPress={() => {
            setLeaving(true);
            signOut().finally(() => setLeaving(false));
          }}
        >
          {leaving ? "A sair…" : "Sair"}
        </Button>
        <Text className="text-center text-[13px] leading-[18px] text-muted-foreground">OmniBiz {appVersion()}</Text>
      </View>
    </ScrollView>
  );
}
