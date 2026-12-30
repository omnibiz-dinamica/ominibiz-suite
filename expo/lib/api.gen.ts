// lovable-skill: expo-backend-api@14. Generated from src/routes/api/public/ by `bun run gen:api`; do not edit.
import { api, setTokenProvider } from "./lovable-api";
import { getAccessToken } from "./api-auth";

export { ApiError } from "./lovable-api";

setTokenProvider(getAccessToken);

// An enum value in a response that this build was not generated with reaches screens as this literal.
export const UNKNOWN_ENUM_VALUE = "__unknown__";

interface EnumShape {
  enum?: unknown[];
  props?: Record<string, EnumShape>;
  items?: EnumShape;
  anyOf?: Record<string, EnumShape>;
}

function _knownEnums(value: unknown, shape: EnumShape): unknown {
  if (shape.enum) return shape.enum.includes(value) ? value : UNKNOWN_ENUM_VALUE;
  if (shape.anyOf) {
    const branch = shape.anyOf[value === null ? "null" : Array.isArray(value) ? "array" : typeof value];
    return branch ? _knownEnums(value, branch) : value;
  }
  if (Array.isArray(value)) {
    const items = shape.items;
    return items ? value.map((item) => _knownEnums(item, items)) : value;
  }
  if (value !== null && typeof value === "object" && shape.props) {
    const record = value as Record<string, unknown>;
    for (const [key, prop] of Object.entries(shape.props)) {
      if (Object.prototype.hasOwnProperty.call(record, key)) record[key] = _knownEnums(record[key], prop);
    }
  }
  return value;
}

export interface AddDeliveryPhotoInput {
  taskId: string;
  kind: "antes" | "depois";
  path: string;
}
export interface AddDeliveryPhotoOutput {
  status: "nenhum" | "rascunho" | "enviado" | "__unknown__";
  canEdit: boolean;
  maxPhotos: number;
  before: {
    path: string;
    url: string | null;
  }[];
  after: {
    path: string;
    url: string | null;
  }[];
  notes: string | null;
}
/** Junta ao rascunho uma foto já enviada pela ligação de createDeliveryPhotoUpload. */
export function addDeliveryPhoto(input: AddDeliveryPhotoInput): Promise<AddDeliveryPhotoOutput> {
  const { taskId, ...rest } = input;
  return api.put<AddDeliveryPhotoOutput>(`/api/public/mobile/delivery-photos/${encodeURIComponent(String(taskId))}`, rest).then((data) => _knownEnums(data, {"props":{"status":{"enum":["nenhum","rascunho","enviado"]}}}) as AddDeliveryPhotoOutput);
}

export interface CreateDeliveryPhotoUploadInput {
  taskId: string;
  kind: "antes" | "depois";
}
export interface CreateDeliveryPhotoUploadOutput {
  path: string;
  uploadUrl: string;
}
/** Ligação de envio para uma foto (antes/depois) do relatório de entrega. A foto só conta depois de addDeliveryPhoto. */
export function createDeliveryPhotoUpload(input: CreateDeliveryPhotoUploadInput): Promise<CreateDeliveryPhotoUploadOutput> {
  const { taskId, ...rest } = input;
  return api.post<CreateDeliveryPhotoUploadOutput>(`/api/public/mobile/delivery-photos/${encodeURIComponent(String(taskId))}`, rest);
}

export interface GetDeliveryReportInput {
  taskId: string;
}
export interface GetDeliveryReportOutput {
  status: "nenhum" | "rascunho" | "enviado" | "__unknown__";
  canEdit: boolean;
  maxPhotos: number;
  before: {
    path: string;
    url: string | null;
  }[];
  after: {
    path: string;
    url: string | null;
  }[];
  notes: string | null;
}
/** Fotos e observações do relatório de entrega de uma tarefa (vazio enquanto não houver rascunho). */
export function getDeliveryReport(input: GetDeliveryReportInput): Promise<GetDeliveryReportOutput> {
  const { taskId, ...rest } = input;
  return api.get<GetDeliveryReportOutput>(`/api/public/mobile/delivery/${encodeURIComponent(String(taskId))}` + "?input=" + encodeURIComponent(JSON.stringify(rest))).then((data) => _knownEnums(data, {"props":{"status":{"enum":["nenhum","rascunho","enviado"]}}}) as GetDeliveryReportOutput);
}

export interface GetMeOutput {
  id: string;
  fullName: string | null;
  jobTitle: string | null;
  phone: string | null;
  avatarUrl: string | null;
  companyId: string | null;
  companyName: string | null;
  timeZone: string;
  language: string | null;
  blocked: boolean;
}
/** Perfil de quem tem sessão iniciada na app móvel. */
export function getMe(): Promise<GetMeOutput> {
  return api.get<GetMeOutput>(`/api/public/mobile/me`);
}

export interface GetPayslipLinkInput {
  id: string;
}
export interface GetPayslipLinkOutput {
  url: string;
  fileName: string;
  expiresInSeconds: number;
}
/** Ligação temporária (5 minutos) para abrir o PDF de um recibo próprio. */
export function getPayslipLink(input: GetPayslipLinkInput): Promise<GetPayslipLinkOutput> {
  const { id, ...rest } = input;
  return api.get<GetPayslipLinkOutput>(`/api/public/mobile/payslips/${encodeURIComponent(String(id))}/link` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface GetPunchStateOutput {
  serverNow: string;
  open: {
    timeEntryId: string;
    taskId: string | null;
    taskTitle: string | null;
    clientName: string | null;
    startedAt: string;
    paused: boolean;
    pausedAt: string | null;
    workedSeconds: number;
  } | null;
}
/** Ponto aberto de quem chama (ou nenhum). */
export function getPunchState(): Promise<GetPunchStateOutput> {
  return api.get<GetPunchStateOutput>(`/api/public/mobile/punch`);
}

export interface GetTaskInput {
  id: string;
}
export interface GetTaskOutput {
  id: string;
  title: string;
  status: "pendente" | "em_andamento" | "concluido" | "cancelado" | "ausente" | "autorizado" | "__unknown__";
  clientName: string | null;
  scheduledFor: string | null;
  scheduledEnd: string | null;
  workDate: string | null;
  location: string | null;
  deliveryReportRequired: boolean;
  deliveryStatus: "nenhum" | "rascunho" | "enviado" | "__unknown__";
  description: string | null;
  instructions: string | null;
  address: string | null;
  startedAt: string | null;
  completedAt: string | null;
}
/** Detalhe de uma tarefa, com as instruções do cliente. */
export function getTask(input: GetTaskInput): Promise<GetTaskOutput> {
  const { id, ...rest } = input;
  return api.get<GetTaskOutput>(`/api/public/mobile/tasks/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest))).then((data) => _knownEnums(data, {"props":{"status":{"enum":["pendente","em_andamento","concluido","cancelado","ausente","autorizado"]},"deliveryStatus":{"enum":["nenhum","rascunho","enviado"]}}}) as GetTaskOutput);
}

export interface ListMyDocumentsOutput {
  documents: {
    id: string;
    type: string;
    label: string | null;
    number: string | null;
    validFrom: string | null;
    validUntil: string | null;
    status: string;
  }[];
}
/** Documentos de identificação e validade de quem chama. */
export function listMyDocuments(): Promise<ListMyDocumentsOutput> {
  return api.get<ListMyDocumentsOutput>(`/api/public/mobile/documents`);
}

export interface ListNotificationsInput {
  before?: string;
}
export interface ListNotificationsOutput {
  notifications: {
    id: string;
    title: string;
    body: string | null;
    event: string;
    priority: string;
    taskId: string | null;
    readAt: string | null;
    createdAt: string;
  }[];
  unreadCount: number;
  nextBefore: string | null;
}
/** Notificações de quem chama, das mais recentes para as mais antigas. */
export function listNotifications(input: ListNotificationsInput = {}): Promise<ListNotificationsOutput> {
  return api.get<ListNotificationsOutput>(`/api/public/mobile/notifications` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface ListPayslipsOutput {
  payslips: {
    id: string;
    year: number | null;
    month: number | null;
    netAmount: number | null;
    grossAmount: number | null;
    fileName: string;
    createdAt: string;
  }[];
}
/** Recibos de vencimento de quem chama. */
export function listPayslips(): Promise<ListPayslipsOutput> {
  return api.get<ListPayslipsOutput>(`/api/public/mobile/payslips`);
}

export interface ListPunchHistoryInput {
  days?: number;
}
export interface ListPunchHistoryOutput {
  records: {
    id: string;
    startedAt: string;
    endedAt: string | null;
    effectiveMinutes: number | null;
    taskTitle: string | null;
    clientName: string | null;
    workDate: string | null;
  }[];
}
/** Últimos registos de ponto fechados de quem chama (sem os anulados). */
export function listPunchHistory(input: ListPunchHistoryInput = {}): Promise<ListPunchHistoryOutput> {
  return api.get<ListPunchHistoryOutput>(`/api/public/mobile/punch-history` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface ListTasksInput {
  date?: string;
}
export interface ListTasksOutput {
  date: string;
  tasks: {
    id: string;
    title: string;
    status: "pendente" | "em_andamento" | "concluido" | "cancelado" | "ausente" | "autorizado" | "__unknown__";
    clientName: string | null;
    scheduledFor: string | null;
    scheduledEnd: string | null;
    workDate: string | null;
    location: string | null;
    deliveryReportRequired: boolean;
    deliveryStatus: "nenhum" | "rascunho" | "enviado" | "__unknown__";
  }[];
}
/** Tarefas atribuídas a quem chama num dia (por omissão, hoje no fuso da empresa). */
export function listTasks(input: ListTasksInput = {}): Promise<ListTasksOutput> {
  return api.get<ListTasksOutput>(`/api/public/mobile/tasks` + "?input=" + encodeURIComponent(JSON.stringify(input))).then((data) => _knownEnums(data, {"props":{"tasks":{"items":{"props":{"status":{"enum":["pendente","em_andamento","concluido","cancelado","ausente","autorizado"]},"deliveryStatus":{"enum":["nenhum","rascunho","enviado"]}}}}}}) as ListTasksOutput);
}

export interface MarkNotificationsReadInput {
  id?: string;
  all?: boolean;
}
export interface MarkNotificationsReadOutput {
  updated: number;
}
/** Marca uma notificação (id) ou todas (all) como lidas. */
export function markNotificationsRead(input: MarkNotificationsReadInput = {}): Promise<MarkNotificationsReadOutput> {
  return api.post<MarkNotificationsReadOutput>(`/api/public/mobile/notifications`, input);
}

export interface PunchActionInput {
  op: "start" | "pause" | "resume" | "stop";
  taskId?: string;
  timeEntryId?: string;
  lat?: number | null;
  lng?: number | null;
  accuracyM?: number | null;
  gpsStatus: "ok" | "denied" | "timeout" | "no_location";
  capturedAt?: string | null;
  reasonText?: string | null;
  platform?: string;
}
export interface PunchActionOutput {
  success: boolean;
  code: string;
  message: string | null;
  timeEntryId: string | null;
  distanceM: number | null;
  taskCompleted?: boolean;
}
/** Entrada, pausa, retomada ou saída, com a leitura de GPS do telemóvel. As regras ficam na base de dados. */
export function punchAction(input: PunchActionInput): Promise<PunchActionOutput> {
  return api.post<PunchActionOutput>(`/api/public/mobile/punch`, input);
}

export interface RemoveDeliveryPhotoInput {
  taskId: string;
  kind: "antes" | "depois";
  path: string;
}
export interface RemoveDeliveryPhotoOutput {
  status: "nenhum" | "rascunho" | "enviado" | "__unknown__";
  canEdit: boolean;
  maxPhotos: number;
  before: {
    path: string;
    url: string | null;
  }[];
  after: {
    path: string;
    url: string | null;
  }[];
  notes: string | null;
}
/** Retira uma foto do rascunho do relatório de entrega e apaga o ficheiro. */
export function removeDeliveryPhoto(input: RemoveDeliveryPhotoInput): Promise<RemoveDeliveryPhotoOutput> {
  const { taskId, ...rest } = input;
  return api.delete<RemoveDeliveryPhotoOutput>(`/api/public/mobile/delivery-photos/${encodeURIComponent(String(taskId))}` + "?input=" + encodeURIComponent(JSON.stringify(rest))).then((data) => _knownEnums(data, {"props":{"status":{"enum":["nenhum","rascunho","enviado"]}}}) as RemoveDeliveryPhotoOutput);
}

export interface UpdateDeliveryNotesInput {
  taskId: string;
  notes: string;
}
export interface UpdateDeliveryNotesOutput {
  status: "nenhum" | "rascunho" | "enviado" | "__unknown__";
  canEdit: boolean;
  maxPhotos: number;
  before: {
    path: string;
    url: string | null;
  }[];
  after: {
    path: string;
    url: string | null;
  }[];
  notes: string | null;
}
/** Guarda as observações do rascunho do relatório de entrega. */
export function updateDeliveryNotes(input: UpdateDeliveryNotesInput): Promise<UpdateDeliveryNotesOutput> {
  const { taskId, ...rest } = input;
  return api.patch<UpdateDeliveryNotesOutput>(`/api/public/mobile/delivery/${encodeURIComponent(String(taskId))}`, rest).then((data) => _knownEnums(data, {"props":{"status":{"enum":["nenhum","rascunho","enviado"]}}}) as UpdateDeliveryNotesOutput);
}
