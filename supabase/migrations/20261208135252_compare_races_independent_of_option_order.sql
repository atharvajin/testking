-- Option and question permutations do not change which paper was attempted.
create function private.race_paper_key(p_sections jsonb) returns jsonb
language sql immutable security invoker set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',s->'id','questions',(
  select coalesce(jsonb_agg(jsonb_build_object('id',q->'id','stem',q->'stem',
   'options',(select jsonb_agg(o order by o) from jsonb_array_elements(q->'options') o),
   'answer',q->'options'->((q->>'correct_index')::integer)) order by q->>'id'),'[]'::jsonb)
  from jsonb_array_elements(s->'questions') q
 )) order by s->>'id'),'[]'::jsonb) from jsonb_array_elements(p_sections) s
$$;
revoke all on function private.race_paper_key(jsonb) from public,anon,authenticated;

do $$ declare definition text;begin
 definition:=pg_get_functiondef('private.get_attempt_race(uuid)'::regprocedure);
 if position('ac.sections=snapshot' in definition)=0 or position('t.question->''options''=q.value->''options'' and t.question->''correct_index''=q.value->''correct_index''' in definition)=0 then
  raise exception 'Unexpected race function definition; comparison update aborted.';
 end if;
 definition:=replace(definition,'ac.sections=snapshot','private.race_paper_key(ac.sections)=private.race_paper_key(snapshot)');
 definition:=replace(definition,'t.question->''options''=q.value->''options'' and t.question->''correct_index''=q.value->''correct_index''',
  '(select jsonb_agg(o order by o) from jsonb_array_elements(t.question->''options'') o)=(select jsonb_agg(o order by o) from jsonb_array_elements(q.value->''options'') o) and t.question->''options''->((t.question->>''correct_index'')::integer)=q.value->''options''->((q.value->>''correct_index'')::integer)');
 execute definition;
end $$;
