// Esquemas partilhados das operações da app móvel (src/routes/api/public/mobile).
// São o contrato com as apps instaladas: só se acrescentam campos (ver AGENTS.md).
import { z } from "zod/v4";

export const IsoDateTime = z.iso.datetime({ offset: true });
/** Data de calendário AAAA-MM-DD. */
export const DayKey = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const TaskStatus = z.enum(["pendente", "em_andamento", "concluido", "cancelado", "ausente", "autorizado"]);
export const DeliveryStatus = z.enum(["nenhum", "rascunho", "enviado"]);

export const TaskSummary = z.object({
  id: z.uuid(),
  title: z.string(),
  status: TaskStatus,
  clientName: z.string().nullable(),
  scheduledFor: IsoDateTime.nullable(),
  scheduledEnd: IsoDateTime.nullable(),
  workDate: DayKey.nullable(),
  location: z.string().nullable(),
  deliveryReportRequired: z.boolean(),
  deliveryStatus: DeliveryStatus,
});

export const TaskDetail = TaskSummary.extend({
  description: z.string().nullable(),
  instructions: z.string().nullable(),
  address: z.string().nullable(),
  startedAt: IsoDateTime.nullable(),
  completedAt: IsoDateTime.nullable(),
});

export const Me = z.object({
  id: z.uuid(),
  fullName: z.string().nullable(),
  jobTitle: z.string().nullable(),
  phone: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  companyId: z.uuid().nullable(),
  companyName: z.string().nullable(),
  timeZone: z.string(),
  language: z.string().nullable(),
  /** Conta desativada ou bloqueada: a app termina a sessão. */
  blocked: z.boolean(),
});

export const OpenPunch = z.object({
  timeEntryId: z.uuid(),
  taskId: z.uuid().nullable(),
  taskTitle: z.string().nullable(),
  clientName: z.string().nullable(),
  startedAt: IsoDateTime,
  paused: z.boolean(),
  pausedAt: IsoDateTime.nullable(),
  /** Segundos trabalhados (sem pausas) no instante `serverNow`. */
  workedSeconds: z.number().int().nonnegative(),
});

export const PunchState = z.object({ serverNow: IsoDateTime, open: OpenPunch.nullable() });

export const PunchActionInput = z.object({
  op: z.enum(["start", "pause", "resume", "stop"]),
  taskId: z.uuid().optional(),
  timeEntryId: z.uuid().optional(),
  lat: z.number().min(-90).max(90).nullable().optional(),
  lng: z.number().min(-180).max(180).nullable().optional(),
  accuracyM: z.number().nonnegative().nullable().optional(),
  gpsStatus: z.enum(["ok", "denied", "timeout", "no_location"]),
  capturedAt: IsoDateTime.nullable().optional(),
  reasonText: z.string().trim().max(500).nullable().optional(),
  platform: z.string().max(20).optional(),
});

export const PunchActionResult = z.object({
  success: z.boolean(),
  /** Código devolvido pela base de dados (PUNCH_STARTED, OUT_OF_RADIUS, NEEDS_JUSTIFICATION, ...). */
  code: z.string(),
  message: z.string().nullable(),
  timeEntryId: z.uuid().nullable(),
  distanceM: z.number().nullable(),
  /** Só na saída: falso quando o ponto fechou mas a tarefa não pôde ser dada como concluída. */
  taskCompleted: z.boolean().optional(),
});

export const PunchRecord = z.object({
  id: z.uuid(),
  startedAt: IsoDateTime,
  endedAt: IsoDateTime.nullable(),
  effectiveMinutes: z.number().nullable(),
  taskTitle: z.string().nullable(),
  clientName: z.string().nullable(),
  workDate: DayKey.nullable(),
});

export const NotificationItem = z.object({
  id: z.uuid(),
  title: z.string(),
  body: z.string().nullable(),
  // Texto livre: a lista de eventos cresce e uma app instalada não a deve partir.
  event: z.string(),
  priority: z.string(),
  taskId: z.uuid().nullable(),
  readAt: IsoDateTime.nullable(),
  createdAt: IsoDateTime,
});

export const PayslipItem = z.object({
  id: z.uuid(),
  year: z.number().int().nullable(),
  month: z.number().int().nullable(),
  netAmount: z.number().nullable(),
  grossAmount: z.number().nullable(),
  fileName: z.string(),
  createdAt: IsoDateTime,
});

export const DocumentItem = z.object({
  id: z.uuid(),
  type: z.string(),
  label: z.string().nullable(),
  number: z.string().nullable(),
  validFrom: DayKey.nullable(),
  validUntil: DayKey.nullable(),
  status: z.string(),
});

export const DeliveryPhotoKind = z.enum(["antes", "depois"]);

export const DeliveryPhoto = z.object({
  path: z.string(),
  /** Ligação temporária para mostrar a foto; null quando o ficheiro não está disponível. */
  url: z.url().nullable(),
});

/** Parte do relatório de entrega que a app móvel trata: fotos e observações. */
export const DeliveryReportView = z.object({
  status: DeliveryStatus,
  /** Falso depois de enviado: o relatório fica só para consulta. */
  canEdit: z.boolean(),
  maxPhotos: z.number().int().positive(),
  before: z.array(DeliveryPhoto),
  after: z.array(DeliveryPhoto),
  notes: z.string().nullable(),
});
