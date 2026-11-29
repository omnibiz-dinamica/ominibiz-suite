-- OmniBiz · 29/11/2026 — Onde está o "Spotify café" da Jessica? (SÓ LEITURA)
SELECT 'CLIENTE' AS tipo, c.id::text AS id, c.name AS nome, NULL::text AS funcionario,
       NULL::text AS dia, NULL::text AS hora, NULL::text AS estado,
       to_char(c.created_at AT TIME ZONE 'Europe/Brussels','DD/MM HH24:MI') AS criado_em, NULL::text AS detalhe
FROM public.clients c
WHERE c.name ILIKE '%spot%' OR c.name ILIKE '%spoti%'
UNION ALL
SELECT 'RECORRENCIA', r.id::text, r.title, p.full_name,
       r.start_date::text || COALESCE(' até ' || r.end_date::text, ''), r.scheduled_time::text,
       r.frequency::text || ' · ' || r.status::text || COALESCE(' (' || r.ended_reason || ')', ''),
       to_char(r.created_at AT TIME ZONE 'Europe/Brussels','DD/MM HH24:MI'),
       'cliente: ' || COALESCE(c.name, 'sem cliente') || ' · tarefas geradas: ' ||
       (SELECT count(*) FROM public.tasks t WHERE t.recurrence_id = r.id AND t.deleted_at IS NULL)
FROM public.task_recurrences r
LEFT JOIN public.clients c ON c.id = r.client_id
LEFT JOIN public.profiles p ON p.id = r.assigned_to
WHERE r.title ILIKE '%spot%' OR c.name ILIKE '%spot%'
   OR (r.created_at > now() - interval '2 days' AND p.full_name ILIKE 'jessica%')
UNION ALL
SELECT 'TAREFA', t.id::text, t.title, p.full_name,
       COALESCE(t.recurrence_date::text, to_char(t.scheduled_for AT TIME ZONE 'UTC','YYYY-MM-DD')),
       to_char(t.scheduled_for AT TIME ZONE 'UTC','HH24:MI'),
       t.status::text || CASE WHEN t.deleted_at IS NOT NULL THEN ' (APAGADA)' ELSE '' END
                      || CASE WHEN t.archived_at IS NOT NULL THEN ' (ARQUIVADA)' ELSE '' END,
       to_char(t.created_at AT TIME ZONE 'Europe/Brussels','DD/MM HH24:MI'),
       'cliente: ' || COALESCE(c.name, 'sem cliente')
FROM public.tasks t
LEFT JOIN public.clients c ON c.id = t.client_id
LEFT JOIN public.profiles p ON p.id = t.assigned_to
WHERE (t.title ILIKE '%spot%' OR c.name ILIKE '%spot%')
   OR (t.created_at > now() - interval '2 days' AND p.full_name ILIKE 'jessica%')
ORDER BY 1, 8 DESC
LIMIT 60;
