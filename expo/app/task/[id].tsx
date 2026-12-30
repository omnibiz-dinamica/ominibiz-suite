import { Image } from "expo-image";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LoadFailed, RowsSkeleton, SectionTitle } from "@/components/app/states";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { useAccount } from "@/lib/account";
import {
  getDeliveryReport,
  getTask,
  removeDeliveryPhoto,
  updateDeliveryNotes,
  type GetDeliveryReportOutput,
  type GetTaskOutput,
} from "@/lib/api.gen";
import { pickPhoto, uploadDeliveryPhoto, type PhotoKind, type PhotoSource } from "@/lib/delivery-photos";
import { formatDayKey, formatTimeRange, taskStatusLabel } from "@/lib/format";
import { readable } from "@/lib/layout";
import { space } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

interface TaskData {
  task: GetTaskOutput;
  delivery: GetDeliveryReportOutput | null;
}

const PICK_PROBLEM = {
  denied: "A app não tem acesso à câmara. Dê-lhe acesso nas definições do telemóvel, ou escolha uma foto já tirada.",
  unavailable: "Não foi possível abrir a câmara neste telemóvel. Escolha uma foto já tirada.",
  format: "Só são aceites fotos em JPEG. Escolha outra foto ou tire uma nova.",
} as const;

function Block({ label, children }: { label: string; children: string | null | undefined }) {
  if (!children?.trim()) return null;
  return (
    <View className="gap-inline pb-inset">
      <Text className="text-[13px] leading-[18px] text-muted-foreground">{label}</Text>
      <Text className="text-[17px] leading-[24px] text-foreground">{children.trim()}</Text>
    </View>
  );
}

export default function TaskScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { timeZone } = useAccount();
  const [notes, setNotes] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const load = useLoad<TaskData>(async () => {
    const task = await getTask({ id });
    const delivery = task.deliveryReportRequired ? await getDeliveryReport({ taskId: id }) : null;
    return { task, delivery };
  });
  const data = load.data;
  const task = data?.task;
  const delivery = data?.delivery ?? null;
  const shownNotes = notes ?? delivery?.notes ?? "";
  const notesChanged = notes !== null && notes !== (delivery?.notes ?? "");

  function setDelivery(next: GetDeliveryReportOutput) {
    if (data) load.setData({ ...data, delivery: next });
  }

  async function add(kind: PhotoKind, source: PhotoSource) {
    if (busy) return;
    setProblem(null);
    const picked = await pickPhoto(source);
    if (!picked.ok) {
      if (picked.reason !== "cancelled") setProblem(PICK_PROBLEM[picked.reason]);
      return;
    }
    setBusy(`${kind}-add`);
    try {
      setDelivery(await uploadDeliveryPhoto(id, kind, picked.uri));
      toast.show({ message: "Foto guardada" });
    } catch {
      setProblem("Não foi possível guardar a foto. Verifique a ligação à internet e tente de novo.");
    } finally {
      setBusy(null);
    }
  }

  async function remove(kind: PhotoKind, path: string) {
    if (busy) return;
    setBusy(path);
    setProblem(null);
    try {
      setDelivery(await removeDeliveryPhoto({ taskId: id, kind, path }));
      toast.show({ message: "Foto removida" });
    } catch {
      setProblem("Não foi possível remover a foto. Tente de novo.");
    } finally {
      setBusy(null);
    }
  }

  async function saveNotes() {
    if (busy || notes === null) return;
    setBusy("notes");
    setProblem(null);
    try {
      setDelivery(await updateDeliveryNotes({ taskId: id, notes }));
      setNotes(null);
      toast.show({ message: "Observações guardadas" });
    } catch {
      setProblem("Não foi possível guardar as observações. Tente de novo.");
    } finally {
      setBusy(null);
    }
  }

  function photos(kind: PhotoKind, title: string) {
    if (!delivery) return null;
    const list = kind === "antes" ? delivery.before : delivery.after;
    const full = list.length >= delivery.maxPhotos;
    return (
      <View className="gap-item pb-group">
        <Text className="text-[17px] font-semibold leading-[22px] text-foreground">
          {title} ({list.length})
        </Text>
        {list.length > 0 ? (
          <View className="flex-row flex-wrap gap-item">
            {list.map((photo, i) => (
              <View key={photo.path} className="w-[104px] gap-inline">
                {photo.url ? (
                  <Image
                    source={{ uri: photo.url }}
                    accessibilityLabel={`${title}, foto ${i + 1}`}
                    contentFit="cover"
                    transition={200}
                    style={{ width: 104, height: 104, borderRadius: 12 }}
                  />
                ) : (
                  <View className="h-[104px] w-[104px] items-center justify-center rounded-control bg-muted">
                    <Text className="text-[13px] text-muted-foreground">Indisponível</Text>
                  </View>
                )}
                {delivery.canEdit ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Remover foto ${i + 1} de ${title}`}
                    disabled={!!busy}
                    onPress={() => remove(kind, photo.path)}
                    className="min-h-[44px] items-center justify-center rounded-control active:bg-secondary"
                  >
                    <Text className="text-[15px] text-destructive">{busy === photo.path ? "A remover…" : "Remover"}</Text>
                  </Pressable>
                ) : null}
              </View>
            ))}
          </View>
        ) : (
          <Text className="text-[15px] leading-[20px] text-muted-foreground">Ainda sem fotos.</Text>
        )}
        {delivery.canEdit ? (
          full ? (
            <Text className="text-[15px] leading-[20px] text-muted-foreground">Chegou ao máximo de {delivery.maxPhotos} fotos.</Text>
          ) : (
            <View className="flex-row gap-item">
              <Button className="flex-1" disabled={!!busy} onPress={() => add(kind, "camera")}>
                {busy === `${kind}-add` ? "A guardar…" : "Tirar foto"}
              </Button>
              <Button className="flex-1" variant="tinted" disabled={!!busy} onPress={() => add(kind, "library")}>
                Escolher foto
              </Button>
            </View>
          )
        ) : null}
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        className="flex-1 bg-background"
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ ...readable, paddingHorizontal: space.margin, paddingTop: space.inset, paddingBottom: insets.bottom + space.group }}
      >
        {load.loading && !data ? <RowsSkeleton /> : null}
        {load.failed ? <LoadFailed what="a tarefa" onRetry={load.reload} /> : null}
        {task ? (
          <View>
            <View className="gap-inline pb-group">
              <Text accessibilityRole="header" className="text-[28px] font-bold leading-[34px] text-foreground">
                {task.title}
              </Text>
              <Text className="text-[17px] leading-[22px] text-muted-foreground">
                {[task.clientName, taskStatusLabel(task.status)].filter(Boolean).join(" · ")}
              </Text>
            </View>
            <Block label="Quando">
              {[formatDayKey(task.workDate), formatTimeRange(task.scheduledFor, task.scheduledEnd, timeZone)].filter(Boolean).join(", ")}
            </Block>
            <Block label="Morada">{task.address ?? task.location}</Block>
            <Block label="Descrição">{task.description}</Block>
            <Block label="Instruções do cliente">{task.instructions}</Block>

            {delivery ? (
              <View>
                <SectionTitle>Relatório de entrega</SectionTitle>
                <Text className="pb-inset text-[15px] leading-[20px] text-muted-foreground">
                  {delivery.canEdit
                    ? "Junte aqui as fotos e as observações. As perguntas, a assinatura do cliente e o envio fazem-se no site."
                    : "Este relatório já foi enviado e fica só para consulta."}
                </Text>
                {problem ? (
                  <Text accessibilityRole="alert" className="pb-inset text-[15px] leading-[20px] text-destructive">
                    {problem}
                  </Text>
                ) : null}
                {photos("antes", "Fotos antes")}
                {photos("depois", "Fotos depois")}
                <View className="gap-stack">
                  <Text className="text-[17px] font-semibold leading-[22px] text-foreground">Observações</Text>
                  {delivery.canEdit ? (
                    <>
                      <Input
                        accessibilityLabel="Observações"
                        value={shownNotes}
                        onChangeText={setNotes}
                        multiline
                        maxLength={4000}
                        className="min-h-[112px]"
                        style={{ textAlignVertical: "top" }}
                      />
                      {notesChanged ? (
                        <Button variant="tinted" disabled={!!busy} onPress={saveNotes}>
                          {busy === "notes" ? "A guardar…" : "Guardar observações"}
                        </Button>
                      ) : null}
                    </>
                  ) : (
                    <Text className="text-[17px] leading-[24px] text-foreground">{delivery.notes?.trim() || "Sem observações."}</Text>
                  )}
                </View>
              </View>
            ) : null}
          </View>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
