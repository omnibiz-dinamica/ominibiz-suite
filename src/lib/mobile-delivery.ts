// Regras puras das fotos do relatório de entrega enviadas pela app móvel.
import { deliveryFolder } from "@/lib/tasks/delivery-report";

export type DeliveryPhotoKind = "antes" | "depois";

const PHOTO_FILE = /^(antes|depois)-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$/;

/** Só aceita uma foto da própria tarefa, do lado certo (antes/depois) e com o nome que o servidor gerou. */
export function isDeliveryPhotoPath(path: string, companyId: string, taskId: string, kind: DeliveryPhotoKind): boolean {
  const folder = deliveryFolder(companyId, taskId);
  if (!path.startsWith(folder)) return false;
  const file = path.slice(folder.length);
  const match = PHOTO_FILE.exec(file);
  return !!match && match[1] === kind;
}

/** Quantas fotos ainda cabem num dos lados. */
export function deliveryPhotoRoom(current: number, max: number): number {
  return Math.max(0, max - Math.max(0, current));
}
