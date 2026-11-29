-- OmniBiz · Ticket 340 — de onde veio o "concluído" de 16/11 na tarefa de 22/11 (SÓ LEITURA)
WITH a AS (SELECT id FROM public.profiles WHERE full_name ILIKE 'ariana%')
SELECT 'PONTO' AS tipo, te.id::text AS id,
       to_char(te.started_at AT TIME ZONE 'Europe/Brussels','DD/MM HH24:MI') AS inicio,
       to_char(te.ended_at AT TIME ZONE 'Europe/Brussels','DD/MM HH24:MI') AS fim,
       te.effective_minutes AS minutos, te.origin, te.voided_at IS NOT NULL AS anulado,
       te.task_id::text AS tarefa_id, COALESCE(t.recurrence_date::text, '') AS dia_tarefa,
       t.status::text AS estado_tarefa, te.last_edit_reason AS detalhe
FROM a JOIN public.time_entries te ON te.user_id = a.id
LEFT JOIN public.tasks t ON t.id = te.task_id
WHERE te.started_at >= '2026-11-15 12:00+01' AND te.started_at < '2026-11-16 12:00+01'
UNION ALL
SELECT 'AUDITORIA_PONTO', au.time_entry_id::text,
       to_char(au.created_at AT TIME ZONE 'Europe/Brussels','DD/MM HH24:MI'), NULL, NULL, au.action, NULL,
       NULL, NULL, NULL, COALESCE(au.reason, '') || ' ' || COALESCE(au.changes::text, '')
FROM a JOIN public.time_entries te ON te.user_id = a.id
JOIN public.time_entries_audit au ON au.time_entry_id = te.id
WHERE te.started_at >= '2026-11-15 12:00+01' AND te.started_at < '2026-11-16 12:00+01'
UNION ALL
SELECT 'TAREFA', t.id::text,
       to_char(t.scheduled_for AT TIME ZONE 'UTC','DD/MM HH24:MI'), to_char(t.scheduled_end AT TIME ZONE 'UTC','DD/MM HH24:MI'),
       NULL, NULL, t.deleted_at IS NOT NULL, t.recurrence_id::text, t.recurrence_date::text, t.status::text,
       'iniciada ' || COALESCE(to_char(t.started_at AT TIME ZONE 'Europe/Brussels','DD/MM HH24:MI'), '-') ||
       ' concluída ' || COALESCE(to_char(t.completed_at AT TIME ZONE 'Europe/Brussels','DD/MM HH24:MI'), '-') ||
       ' alterada ' || to_char(t.updated_at AT TIME ZONE 'Europe/Brussels','DD/MM HH24:MI')
FROM a JOIN public.tasks t ON t.assigned_to = a.id
WHERE t.recurrence_id = (SELECT recurrence_id FROM public.tasks WHERE id = 'd34938df-b27a-4ed1-8b3a-bc32bb5903fa')
  AND t.recurrence_date BETWEEN '2026-11-14' AND '2026-11-23'
ORDER BY 1, 3;
