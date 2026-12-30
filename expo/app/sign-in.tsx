import { Link } from "expo-router";
import { useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, type TextInputInstance, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { takeBlockedNotice } from "@/lib/account";
import { readable } from "@/lib/layout";
import { signIn } from "@/lib/supabase-auth";
import { space } from "@/lib/theme";

export default function SignInScreen() {
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(() =>
    takeBlockedNotice() ? "A sua conta está desativada. Fale com o seu gestor." : null,
  );
  const passwordRef = useRef<TextInputInstance>(null);

  async function submit() {
    const address = email.trim();
    if (!address || !password) {
      setProblem("Escreva o e-mail e a senha.");
      return;
    }
    setBusy(true);
    setProblem(null);
    try {
      await signIn(address, password);
    } catch (error) {
      const wrong = error instanceof Error && /invalid login credentials/i.test(error.message);
      setProblem(wrong ? "E-mail ou senha incorretos." : "Não foi possível iniciar sessão. Verifique a ligação e tente de novo.");
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        className="flex-1 bg-background"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          ...readable,
          flexGrow: 1,
          justifyContent: "center",
          paddingHorizontal: space.margin,
          paddingTop: insets.top + space.group,
          paddingBottom: insets.bottom + space.group,
        }}
      >
        <View className="gap-stack pb-group">
          <View className="h-[6px] w-[56px] rounded-full bg-primary" />
          <Text accessibilityRole="header" className="text-[34px] font-bold leading-[41px] tracking-tight text-foreground">
            OmniBiz
          </Text>
          <Text className="text-[17px] leading-[22px] text-muted-foreground">Entre com a conta que usa no site.</Text>
        </View>

        <View className="gap-inset">
          <View className="gap-stack">
            <Text className="text-[15px] leading-[20px] text-foreground">E-mail</Text>
            <Input
              accessibilityLabel="E-mail"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              keyboardType="email-address"
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
            />
          </View>
          <View className="gap-stack">
            <Text className="text-[15px] leading-[20px] text-foreground">Senha</Text>
            <Input
              ref={passwordRef}
              accessibilityLabel="Senha"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoCapitalize="none"
              autoComplete="current-password"
              textContentType="password"
              returnKeyType="go"
              onSubmitEditing={submit}
            />
          </View>
          {problem ? (
            <Text accessibilityRole="alert" className="text-[15px] leading-[20px] text-destructive">
              {problem}
            </Text>
          ) : null}
          <Button onPress={submit} disabled={busy} className={busy ? "opacity-60" : undefined}>
            {busy ? "A entrar…" : "Entrar"}
          </Button>
        </View>

        <View className="items-start gap-stack pt-group">
          <Text className="text-[13px] leading-[18px] text-muted-foreground">
            As contas são criadas pela sua empresa. Se não tem acesso, fale com o seu gestor.
          </Text>
          <Link href="/privacy-policy" className="min-h-[44px] py-item text-[15px] text-secondary-foreground">
            Política de privacidade
          </Link>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
