-- OmniBiz · Ticket 340 — Ariana, Truckstop 22/11 concluída sem picagem (SÓ LEITURA)
WITH a AS (SELECT id FROM public.profiles WHERE full_name ILIKE 'ariana%')
SELECT 'TAREFA' AS tipo, t.id::text AS id, cl.name AS cliente,
       COALESCE(t.recurrence_date::text, '') AS dia_tarefa,
       to_char(t.scheduled_for AT TIME ZONE 'UTC','DD/MM HH24:MI') AS inicio,
       to_char(t.scheduled_end AT TIME ZONE 'UTC','DD/MM HH24:MI') AS fim,
       t.status::text AS estado, t.deleted_at IS NOT NULL AS apagada,
       to_char(t.started_at AT TIME ZONE 'Europe/Brussels','DD/MM HH24:MI') AS iniciada_em,
       to_char(t.completed_at AT TIME ZONE 'Europe/Brussels','DD/MM HH24:MI') AS concluida_em,
       NULL::text AS ponto_task_id, NULL::int AS minutos, NULL::text AS detalhe
FROM a JOIN public.tasks t ON t.assigned_to = a.id
LEFT JOIN public.clients cl ON cl.id = t.client_id
WHERE COALESCE(t.recurrence_date, (t.scheduled_for AT TIME ZONE 'UTC')::date) BETWEEN '2026-11-21' AND '2026-11-23'
UNION ALL
SELECT 'PONTO', te.id::text, cl.name, COALESCE(t.recurrence_date::text, ''),
       to_char(te.started_at AT TIME ZONE 'Europe/Brussels','DD/MM HH24:MI'),
       to_char(te.ended_at AT TIME ZONE 'Europe/Brussels','DD/MM HH24:MI'),
       t.status::text, te.voided_at IS NOT NULL, NULL, NULL,
       te.task_id::text, te.effective_minutes, te.origin
FROM a JOIN public.time_entries te ON te.user_id = a.id
LEFT JOIN public.tasks t ON t.id = te.task_id
LEFT JOIN public.clients cl ON cl.id = t.client_id
WHERE te.started_at >= '2026-11-20 12:00+01' AND te.started_at < '2026-11-24 12:00+01'
UNION ALL
SELECT 'HISTORICO', e.task_id::text, cl.name, COALESCE(t.recurrence_date::text, ''),
       to_char(e.created_at AT TIME ZONE 'Europe/Brussels','DD/MM HH24:MI'), NULL,
       e.event::text, NULL, NULL, NULL, NULL, NULL,
       COALESCE(pr.full_name, '?') || ' (' || COALESCE(e.actor_role, '') || '): ' || COALESCE(e.previous_status::text, '') || ' -> ' || COALESCE(e.new_status::text, '') || ' ' || COALESCE(e.reason, '')
FROM a JOIN public.tasks t ON t.assigned_to = a.id
JOIN public.task_audit_events e ON e.task_id = t.id
LEFT JOIN public.profiles pr ON pr.id = e.actor_user_id
LEFT JOIN public.clients cl ON cl.id = t.client_id
WHERE COALESCE(t.recurrence_date, (t.scheduled_for AT TIME ZONE 'UTC')::date) BETWEEN '2026-11-21' AND '2026-11-23'
ORDER BY 1, 5;
