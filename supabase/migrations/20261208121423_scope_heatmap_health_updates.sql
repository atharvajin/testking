-- Supabase's REST role enables safe updates, including inside guarded functions.
do $$declare signature text;definition text;begin
 foreach signature in array array['telemetry.ingest_heatmap(jsonb,text)','telemetry.note_heatmap_failure(text,text)'] loop
  definition:=pg_get_functiondef(signature::regprocedure);
  definition:=regexp_replace(definition,'(update telemetry[.]hm_health set [^;]+)(;)','\1 where singleton\2','g');
  execute definition;
 end loop;
end $$;
