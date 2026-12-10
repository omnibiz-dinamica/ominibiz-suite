/** OmniBiz · 10/12/2026 — SUP-2026-000350: regras das notas da gestão nas tarefas. */
export type TaskManagerNote = {
  id: string;
  body: string;
  created_by: string;
  created_by_name: string | null;
  created_at: string;
  updated_at: string;
};

export const TASK_NOTE_MAX = 2000;

export function validateTaskNote(body: string): string | null {
  const v = body.trim();
  if (!v) return "Escreva a nota.";
  if (v.length > TASK_NOTE_MAX) return `A nota pode ter no máximo ${TASK_NOTE_MAX} caracteres.`;
  return null;
}

/** Igual às notas da ficha: quem escreveu, o owner ou o Super Admin. */
export function canEditTaskNote(
  note: Pick<TaskManagerNote, "created_by">,
  who: { userId: string | null; isOwner?: boolean; isSuperAdmin?: boolean },
): boolean {
  return !!who.userId && (note.created_by === who.userId || !!who.isOwner || !!who.isSuperAdmin);
}

export function noteErrorMessage(raw: string): string {
  if (/row-level security|permission denied/i.test(raw)) return "Só a gestão pode escrever ou alterar estas notas.";
  if (/task_not_found/.test(raw)) return "Tarefa não encontrada.";
  if (/task_manager_notes_body_check|violates check constraint/.test(raw))
    return `A nota tem de ter entre 1 e ${TASK_NOTE_MAX} caracteres.`;
  if (/task_manager_notes|schema cache/.test(raw)) return "As notas da gestão ainda não estão ativas neste sistema.";
  return raw;
}
