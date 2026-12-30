import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, RefreshControl, View } from "react-native";

import { EmptyLine, LoadFailed, RowsSkeleton, ScreenTitle, SectionTitle, Separator } from "@/components/app/states";
import { useNow } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { useAccount } from "@/lib/account";
import {
  getPunchState,
  listPunchHistory,
  listTasks,
  punchAction,
  type GetPunchStateOutput,
  type ListPunchHistoryOutput,
  type ListTasksOutput,
} from "@/lib/api.gen";
import { formatDayKey, formatMinutes, formatTimeRange } from "@/lib/format";
import { success as successHaptic, tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { readPosition } from "@/lib/location";
import { canStartTask, clock, elapsedSeconds, punchFailureText, punchPhase } from "@/lib/punch";
import { symbolProps } from "@/lib/symbols";
import { useTabInsets } from "@/lib/tab-insets";
import { space, useThemeColors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

type Op = "start" | "pause" | "resume" | "stop";
type PunchRecord = ListPunchHistoryOutput["records"][number];
type Task = ListTasksOutput["tasks"][number];

interface PunchData {
  state: GetPunchStateOutput;
  day: string;
  tasks: Task[];
  records: PunchRecord[];
  fetchedAt: number;
}

const DONE_TEXT: Record<Op, string> = {
  start: "Entrada registada",
  pause: "Pausa registada",
  resume: "Retomada registada",
  stop: "Saída registada",
};

const PHASE_LABEL = { idle: "Sem ponto aberto", running: "Em andamento", paused: "Em pausa" } as const;

/** O relógio do turno: avança ao segundo em andamento e fica parado em pausa. */
function Elapsed({ data }: { data: PunchData }) {
  const now = useNow("second");
  const seconds = elapsedSeconds(data.state.open, data.fetchedAt, now.getTime());
  return (
    <Text
      accessibilityLabel={`Tempo trabalhado ${clock(seconds)}`}
      className="text-[64px] font-bold leading-[76px] tracking-tight text-foreground"
      style={{ fontVariant: ["tabular-nums"] }}
    >
      {clock(seconds)}
    </Text>
  );
}

export default function PunchScreen() {
  const colors = useThemeColors();
  const insets = useTabInsets();
  const toast = useToast();
  const { timeZone } = useAccount();
  const load = useLoad<PunchData>(async () => {
    const [state, tasks, history] = await Promise.all([getPunchState(), listTasks(), listPunchHistory()]);
    return { state, day: tasks.date, tasks: tasks.tasks, records: history.records, fetchedAt: Date.now() };
  });
  const data = load.data;
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState<Op | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [reasonFor, setReasonFor] = useState<Op | null>(null);
  const [reason, setReason] = useState("");
  const [confirmStop, setConfirmStop] = useState(false);

  const startable = data ? data.tasks.filter((t) => canStartTask(t.status)) : [];
  const phase = punchPhase(data?.state.open);
  const chosen = startable.find((t) => t.id === selected) ?? startable[0] ?? null;

  useEffect(() => {
    if (phase !== "idle") setConfirmStop(false);
  }, [phase]);

  async function act(op: Op, reasonText?: string) {
    if (busy) return;
    const open = data?.state.open;
    if (op === "start" ? !chosen : !open) return;
    setBusy(op);
    setProblem(null);
    setConfirmStop(false);
    try {
      const position = await readPosition();
      const result = await punchAction({
        op,
        taskId: op === "start" ? chosen?.id : undefined,
        timeEntryId: op === "start" ? undefined : open?.timeEntryId,
        ...position,
        reasonText: reasonText?.trim() || undefined,
        platform: Platform.OS,
      });
      if (result.success) {
        successHaptic();
        setReasonFor(null);
        setReason("");
        toast.show({
          message: op === "stop" && result.taskCompleted === false ? "Saída registada. A tarefa ficou por concluir no site." : DONE_TEXT[op],
        });
        await load.reload();
      } else if (result.code === "NEEDS_JUSTIFICATION") {
        setReasonFor(op);
        setProblem("Está fora do local da tarefa. Escreva o motivo para registar o ponto mesmo assim.");
      } else {
        if (result.code === "ENTRY_ALREADY_OPEN") await load.reload();
        setProblem(punchFailureText(result.code, result.distanceM));
      }
    } catch {
      setProblem("Não foi possível registar o ponto. Verifique a ligação à internet e tente de novo.");
    } finally {
      setBusy(null);
    }
  }

  const open = data?.state.open ?? null;
  const header = (
    <View>
      <ScreenTitle detail={data ? formatDayKey(data.day) : undefined}>Ponto</ScreenTitle>
      {load.loading && !data ? <RowsSkeleton rows={3} /> : null}
      {load.failed ? <LoadFailed what="o ponto" onRetry={load.reload} /> : null}
      {data ? (
        <View>
          <View className="gap-inline pb-inset pt-inset">
            <View className="flex-row items-center gap-stack">
              <View className={phase === "running" ? "h-[10px] w-[10px] rounded-full bg-primary" : "h-[10px] w-[10px] rounded-full bg-border"} />
              <Text className="text-[17px] font-semibold leading-[22px] text-foreground">{PHASE_LABEL[phase]}</Text>
            </View>
            <Elapsed data={data} />
            {open ? (
              <Text className="text-[17px] leading-[22px] text-muted-foreground">
                {[open.taskTitle, open.clientName].filter(Boolean).join(" · ") || "Tarefa sem nome"}
              </Text>
            ) : null}
          </View>

          {phase === "idle" ? (
            startable.length > 0 ? (
              <View className="pb-inset">
                <Text className="pb-stack text-[15px] leading-[20px] text-muted-foreground">Tarefa em que vai entrar</Text>
                {startable.map((task, i) => {
                  const active = task.id === chosen?.id;
                  return (
                    <View key={task.id}>
                      {i > 0 ? <Separator /> : null}
                      <Pressable
                        accessibilityRole="radio"
                        accessibilityState={{ selected: active }}
                        onPress={() => {
                          tick();
                          setSelected(task.id);
                        }}
                        className="min-h-[56px] flex-row items-center gap-item py-stack active:opacity-70"
                      >
                        <SymbolView
                          {...symbolProps(active ? "checkmark.circle.fill" : "circle", { android: active ? "check_circle" : "radio_button_unchecked" })}
                          size={24}
                          tintColor={active ? colors.secondaryForeground : colors.mutedForeground}
                        />
                        <View className="flex-1">
                          <Text className="text-[17px] leading-[22px] text-foreground" numberOfLines={2}>
                            {task.title}
                          </Text>
                          <Text className="text-[15px] leading-[20px] text-muted-foreground" numberOfLines={1}>
                            {[formatTimeRange(task.scheduledFor, task.scheduledEnd, timeZone), task.clientName].filter(Boolean).join(" · ")}
                          </Text>
                        </View>
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            ) : (
              <EmptyLine>Não tem tarefas por iniciar hoje. Quando o gestor lhe atribuir uma, aparece aqui.</EmptyLine>
            )
          ) : null}

          {reasonFor ? (
            <View className="gap-stack pb-inset">
              <Text className="text-[15px] leading-[20px] text-foreground">Motivo</Text>
              <Input
                accessibilityLabel="Motivo"
                value={reason}
                onChangeText={setReason}
                multiline
                maxLength={500}
                className="min-h-[88px]"
                style={{ textAlignVertical: "top" }}
              />
            </View>
          ) : null}
          {problem ? (
            <Text accessibilityRole="alert" className="pb-inset text-[15px] leading-[20px] text-destructive">
              {problem}
            </Text>
          ) : null}

          <View className="gap-item">
            {reasonFor ? (
              <>
                <Button onPress={() => act(reasonFor, reason)} disabled={!!busy || reason.trim().length < 3} className={busy || reason.trim().length < 3 ? "opacity-50" : undefined}>
                  {busy ? "A registar…" : "Registar com este motivo"}
                </Button>
                <Button
                  variant="ghost"
                  onPress={() => {
                    setReasonFor(null);
                    setProblem(null);
                  }}
                >
                  Cancelar
                </Button>
              </>
            ) : phase === "idle" ? (
              <Button onPress={() => act("start")} disabled={!!busy || !chosen} className={busy || !chosen ? "min-h-[56px] opacity-50" : "min-h-[56px]"}>
                {busy === "start" ? "A registar…" : "Bater entrada"}
              </Button>
            ) : confirmStop ? (
              <>
                <Button onPress={() => act("stop")} disabled={!!busy} className="min-h-[56px]">
                  Confirmar saída
                </Button>
                <Button variant="ghost" onPress={() => setConfirmStop(false)}>
                  Continuar a trabalhar
                </Button>
              </>
            ) : (
              <>
                {phase === "running" ? (
                  <Button variant="tinted" onPress={() => act("pause")} disabled={!!busy} className={busy ? "min-h-[56px] opacity-50" : "min-h-[56px]"}>
                    {busy === "pause" ? "A registar…" : "Fazer pausa"}
                  </Button>
                ) : (
                  <Button onPress={() => act("resume")} disabled={!!busy} className={busy ? "min-h-[56px] opacity-50" : "min-h-[56px]"}>
                    {busy === "resume" ? "A registar…" : "Retomar"}
                  </Button>
                )}
                <Button
                  variant={phase === "running" ? "default" : "tinted"}
                  onPress={() => setConfirmStop(true)}
                  disabled={!!busy}
                  className={busy ? "min-h-[56px] opacity-50" : "min-h-[56px]"}
                >
                  {busy === "stop" ? "A registar…" : "Bater saída"}
                </Button>
              </>
            )}
            <Text className="text-[13px] leading-[18px] text-muted-foreground">
              A localização do telemóvel é lida só no momento em que toca, e fica guardada com o registo.
            </Text>
          </View>

          <SectionTitle>Últimos registos</SectionTitle>
        </View>
      ) : null}
    </View>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <FlatList
        className="flex-1 bg-background"
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        data={data?.records ?? []}
        keyExtractor={(record) => record.id}
        ListHeaderComponent={header}
        ListEmptyComponent={data ? <EmptyLine>Os registos dos últimos 14 dias aparecem aqui depois da primeira saída.</EmptyLine> : undefined}
        ItemSeparatorComponent={Separator}
        refreshControl={<RefreshControl refreshing={load.refreshing} onRefresh={load.refresh} />}
        contentContainerStyle={{ ...readable, paddingHorizontal: space.margin, paddingTop: insets.top, paddingBottom: insets.bottom + space.group }}
        renderItem={({ item }) => (
          <View className="min-h-[56px] flex-row items-center gap-item py-stack">
            <View className="flex-1">
              <Text className="text-[17px] leading-[22px] text-foreground" numberOfLines={1}>
                {item.taskTitle ?? item.clientName ?? "Registo de ponto"}
              </Text>
              <Text className="text-[15px] leading-[20px] text-muted-foreground" numberOfLines={1}>
                {[formatDayKey(item.workDate, false), formatTimeRange(item.startedAt, item.endedAt, timeZone)].filter(Boolean).join(", ")}
              </Text>
            </View>
            <Text className="text-[17px] leading-[22px] text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
              {formatMinutes(item.effectiveMinutes)}
            </Text>
          </View>
        )}
      />
    </KeyboardAvoidingView>
  );
}
