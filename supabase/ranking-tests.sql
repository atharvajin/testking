begin;
insert into auth.users(id,email,raw_user_meta_data) values
 ('71000000-0000-4000-8000-000000000001','rank-one@example.invalid','{"full_name":"Rank One"}'),
 ('71000000-0000-4000-8000-000000000002','rank-two@example.invalid','{"full_name":"Rank Two"}'),
 ('71000000-0000-4000-8000-000000000003','rank-three@example.invalid','{"full_name":"Rank Three"}'),
 ('71000000-0000-4000-8000-000000000004','rank-four@example.invalid','{"full_name":"Rank Four"}');
insert into auth.users(id,email)
 select ('72000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,'rank-page-'||i||'@example.invalid' from generate_series(1,51) i;
insert into public.exams(id,slug,name,status) values('73000000-0000-4000-8000-000000000001','ranking-check','Ranking exam','live');
insert into public.tests(id,exam_id,slug,name,total_questions) values
 ('74000000-0000-4000-8000-000000000001','73000000-0000-4000-8000-000000000001','ranking-first','Ranking first',60),
 ('74000000-0000-4000-8000-000000000002','73000000-0000-4000-8000-000000000001','ranking-second','Ranking second',60);
insert into public.tests(id,exam_id,slug,name,total_questions,kind,owner_id) values
 ('74000000-0000-4000-8000-000000000003','73000000-0000-4000-8000-000000000001','ranking-private','Private practice',60,'personalized','71000000-0000-4000-8000-000000000001');
insert into private.mock_demo_entries(test_id,demo_key,display_name,score) values
 ('74000000-0000-4000-8000-000000000001','demo-a','Demo participant A',55),
 ('74000000-0000-4000-8000-000000000001','demo-b','Demo participant B',40),
 ('74000000-0000-4000-8000-000000000001','demo-c','Demo participant C',-1),
 ('74000000-0000-4000-8000-000000000002','demo-a','Demo participant A',60),
 ('74000000-0000-4000-8000-000000000003','demo-private','Demo private',60);
insert into public.attempts(id,user_id,test_id,status,started_at,submitted_at,score,correct_count,wrong_count,unattempted_count,deadline_at,submit_after,correct_mark,wrong_mark,total_questions) values
 ('75000000-0000-4000-8000-000000000001','71000000-0000-4000-8000-000000000001','74000000-0000-4000-8000-000000000001','submitted','2026-02-01','2026-02-01',40,40,0,20,now(),now(),1,-0.25,60),
 ('75000000-0000-4000-8000-000000000002','71000000-0000-4000-8000-000000000002','74000000-0000-4000-8000-000000000001','submitted','2026-01-01','2026-01-01',50,50,0,10,now(),now(),1,-0.25,60),
 ('75000000-0000-4000-8000-000000000003','71000000-0000-4000-8000-000000000003','74000000-0000-4000-8000-000000000001','submitted','2026-01-01',null,40,40,0,20,now(),now(),1,-0.25,60),
 ('75000000-0000-4000-8000-000000000004','71000000-0000-4000-8000-000000000004','74000000-0000-4000-8000-000000000001','submitted','2026-01-01','2026-01-01',-0.25,0,1,59,now(),now(),1,-0.25,60),
 ('75000000-0000-4000-8000-000000000005','71000000-0000-4000-8000-000000000001','74000000-0000-4000-8000-000000000002','submitted','2026-01-01','2026-01-01',60,60,0,0,now(),now(),1,-0.25,60),
 ('75000000-0000-4000-8000-000000000006','71000000-0000-4000-8000-000000000001','74000000-0000-4000-8000-000000000003','submitted','2026-01-01','2026-01-01',60,60,0,0,now(),now(),1,-0.25,60);
-- More than the REST API's default row cap must not affect deduplication or ranks.
insert into public.attempts(user_id,test_id,status,started_at,submitted_at,score,correct_count,wrong_count,unattempted_count,deadline_at,submit_after,correct_mark,wrong_mark,total_questions)
 select '71000000-0000-4000-8000-000000000001','74000000-0000-4000-8000-000000000001','submitted','2025-01-01','2025-01-01',60,60,0,0,now(),now(),1,-0.25,60 from generate_series(1,1001);
insert into public.attempts(user_id,test_id,status,started_at,submitted_at,score,correct_count,wrong_count,unattempted_count,deadline_at,submit_after,correct_mark,wrong_mark,total_questions)
 select ('72000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,'74000000-0000-4000-8000-000000000001','submitted','2026-01-01','2026-01-01',0,0,0,60,now(),now(),1,-0.25,60 from generate_series(1,51) i;
insert into private.attempt_content(attempt_id,test_name,test_slug,exam_name,sections)
 select a.id,t.name,t.slug,'Ranking exam','[]'::jsonb from public.attempts a join public.tests t on t.id=a.test_id where t.exam_id='73000000-0000-4000-8000-000000000001';
insert into public.attempts(user_id,test_id,status,started_at,submitted_at,score,correct_count,wrong_count,unattempted_count,deadline_at,submit_after,correct_mark,wrong_mark,total_questions,session_id) values
 ('71000000-0000-4000-8000-000000000001','74000000-0000-4000-8000-000000000001','submitted','2026-12-01','2026-12-01',60,60,0,0,now(),now(),1,-0.25,60,'dummy-session-999'),
 ('71000000-0000-4000-8000-000000000001','74000000-0000-4000-8000-000000000001','submitted','2026-12-01','2026-12-01',60,60,0,0,now(),now(),1,-0.25,60,null);
insert into private.attempt_content(attempt_id,test_name,test_slug,exam_name,sections)
 select id,'Dummy with snapshot','dummy','Ranking exam','[]'::jsonb from public.attempts where session_id='dummy-session-999';
select set_config('request.jwt.claims','{"sub":"71000000-0000-4000-8000-000000000001"}',true);
set local role authenticated;
do $$ declare board jsonb; own_rank record; standing jsonb; failed boolean := false; begin
  board := public.get_mock_leaderboard('74000000-0000-4000-8000-000000000001',1);
  if board->>'total'<>'58' or board->>'realTotal'<>'55' or board->>'demoTotal'<>'3' or board->>'myRank'<>'3' or board->>'myRealRank'<>'2' or jsonb_array_length(board->'rows')<>50 then raise exception 'FAIL: cohort, retakes, dummy exclusion or pagination: %',board; end if;
  if (select count(*) from jsonb_array_elements(board->'rows') r where r->>'rank'='3')<>3 then raise exception 'FAIL: equal scores do not share rank'; end if;
  if board->'rows'->0->>'name'<>'Demo participant A' or board->'rows'->0->>'isDemo'<>'true' or board->'rows'->0->'accuracy'<>'null'::jsonb or board->'rows'->0->'submittedAt'<>'null'::jsonb then raise exception 'FAIL: profile name unavailable or sort incorrect'; end if;
  if exists(select 1 from jsonb_array_elements(board->'rows') r where r ?| array['email','user_id','userId','attempt_id']) then raise exception 'FAIL: unnecessary private leaderboard fields'; end if;
  select * into own_rank from public.get_user_mock_ranks() where test_id='74000000-0000-4000-8000-000000000001';
  if own_rank.rank<>3 or own_rank.participants<>58 or own_rank.real_rank<>2 or own_rank.real_participants<>55 or own_rank.attempt_id<>'75000000-0000-4000-8000-000000000001' then raise exception 'FAIL: dashboard disagrees with leaderboard'; end if;
  if exists(select 1 from public.get_user_mock_ranks() where test_id='74000000-0000-4000-8000-000000000003') then raise exception 'FAIL: personalized mock ranked'; end if;
  standing := public.attempt_standing('75000000-0000-4000-8000-000000000001');
  if (select public.attempt_standing(id)->>'ranked' from public.attempts where user_id='71000000-0000-4000-8000-000000000001' and started_at='2025-01-01' limit 1)<>'false' then raise exception 'FAIL: historical retake falsely ranked'; end if;
  if standing->>'rank'<>'3' or standing->>'n'<>'58' or standing->>'real_rank'<>'2' or standing->>'real_n'<>'55' or standing->>'ranked'<>'true' then raise exception 'FAIL: results disagree'; end if;
  if (public.attempt_standing('75000000-0000-4000-8000-000000000005')->>'n')<>'2' then raise exception 'FAIL: cross-mock contamination'; end if;
  begin perform * from private.mock_rankings(array['74000000-0000-4000-8000-000000000001'::uuid]); raise exception 'FAIL: raw rank helper callable'; exception when insufficient_privilege then null; end;
  begin perform public.get_mock_leaderboard('74000000-0000-4000-8000-000000000003'); exception when raise_exception then failed := true; end;
  if not failed then raise exception 'FAIL: private leaderboard accessible'; end if;
  failed := false;
  begin perform public.get_mock_leaderboard('74000000-0000-4000-8000-000000000001',0); exception when raise_exception then failed := true; end;
  if not failed then raise exception 'FAIL: invalid page accepted'; end if;
end $$;
reset role;
select set_config('request.jwt.claims','{"sub":"71000000-0000-4000-8000-000000000004"}',true);
set local role authenticated;
do $$ declare board jsonb; begin
  board := public.get_mock_leaderboard('74000000-0000-4000-8000-000000000001',1);
  if board->>'myRank'<>'57' or board->>'myRealRank'<>'55' then raise exception 'FAIL: own rank missing outside page'; end if;
  board := public.get_mock_leaderboard('74000000-0000-4000-8000-000000000001',2);
  if jsonb_array_length(board->'rows')<>8 or board->'rows'->6->>'score'<>'-0.25' then raise exception 'FAIL: page two or negative score'; end if;
  begin perform public.attempt_standing('75000000-0000-4000-8000-000000000001'); raise exception 'FAIL: another student standings accessible'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role anon;
do $$ begin
  begin perform public.get_mock_leaderboard('74000000-0000-4000-8000-000000000001'); raise exception 'FAIL: anonymous ranks'; exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
select 'Ranking regression checks passed; all synthetic fixtures rolled back.' as result;
