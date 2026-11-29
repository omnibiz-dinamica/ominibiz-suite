-- OmniBiz · 29/11/2026 — tudo o que foi criado hoje, fora das séries HappyKot/Lixo/Ultimatum (SÓ LEITURA)
SELECT 'CLIENTE' AS tipo, c.name AS nome, NULL::text AS funcionario, NULL::text AS dia,
       to_char(c.created_at AT TIME ZONE 'Europe/Brussels','DD/MM HH24:MI') AS criado_em
FROM public.clients c WHERE c.created_at > now() - interval '3 days'
UNION ALL
SELECT 'RECORRENCIA', r.title || ' / ' || COALESCE(c.name, 'sem cliente'), p.full_name, r.start_date::text,
       to_char(r.created_at AT TIME ZONE 'Europe/Brussels','DD/MM HH24:MI')
FROM public.task_recurrences r
LEFT JOIN public.clients c ON c.id = r.client_id
LEFT JOIN public.profiles p ON p.id = r.assigned_to
WHERE r.created_at > now() - interval '3 days'
  AND COALESCE(c.name, '') NOT ILIKE 'happykot%' AND COALESCE(c.name, '') NOT ILIKE 'lixo%'
  AND COALESCE(c.name, '') NOT ILIKE 'ultimatum%'
UNION ALL
SELECT 'TAREFA_AVULSA', t.title || ' / ' || COALESCE(c.name, 'sem cliente'), p.full_name,
       COALESCE(t.recurrence_date::text, to_char(t.scheduled_for AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI'))
         || CASE WHEN t.deleted_at IS NOT NULL THEN ' (APAGADA)' ELSE '' END,
       to_char(t.created_at AT TIME ZONE 'Europe/Brussels','DD/MM HH24:MI')
FROM public.tasks t
LEFT JOIN public.clients c ON c.id = t.client_id
LEFT JOIN public.profiles p ON p.id = t.assigned_to
WHERE t.created_at > now() - interval '3 days' AND t.recurrence_id IS NULL
ORDER BY 1, 5 DESC;
