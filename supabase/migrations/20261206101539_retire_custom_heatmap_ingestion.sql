-- Preserve historical aggregates while retiring the public custom collector.
revoke execute on function public.record_heatmap_clicks(uuid,text,text,jsonb) from public,anon,authenticated;
revoke execute on function telemetry.record_clicks(uuid,text,text,jsonb) from public,anon,authenticated;
