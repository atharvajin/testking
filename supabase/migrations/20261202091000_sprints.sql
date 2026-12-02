-- Section sprints and the Daily 10, built from the existing question bank.

do $$
declare
  spec record; tid uuid; sid uuid; exam uuid; copied integer;
begin
  select id into exam from public.exams where slug='snap';
  if exam is null then return; end if;

  for spec in
    select * from (values
      ('sprint-english-10','English sprint · 10 in 10','Ten General English questions against the clock.',10,10,20,'snap-mock-2','english','sprint'),
      ('sprint-ethics-10','Ethics sprint · 10 in 10','Ten Ethics, Morality & Values questions.',10,10,21,'snap-mock-2','ethics','sprint'),
      ('sprint-reasoning-20','Reasoning sprint · 20 in 25','Twenty Analytical & Logical Reasoning questions.',20,25,22,'snap-mock-2','reasoning','sprint'),
      ('sprint-quant-20','Quant sprint · 20 in 25','Twenty Quantitative, DI & DS questions.',20,25,23,'snap-mock-2','quant','sprint'),
      ('snap-daily-10','Daily 10 · mixed','Ten mixed questions in ten minutes.',10,10,30,'snap-mock-3',null,'daily')
    ) as t(slug,name,description,nq,mins,sort,src_test,src_section,kind)
  loop
    insert into public.tests(exam_id,slug,name,description,status,total_questions,duration_minutes,sort_order,kind)
      values(exam,spec.slug,spec.name,spec.description,'live',spec.nq,spec.mins,spec.sort,spec.kind)
      on conflict(slug) do update set name=excluded.name, description=excluded.description,
        total_questions=excluded.total_questions, duration_minutes=excluded.duration_minutes,
        sort_order=excluded.sort_order, kind=excluded.kind
      returning id into tid;

    insert into public.sections(test_id,name,slug,question_count,sort_order)
      values(tid,case when spec.src_section is null then 'Daily 10' else
        (select s.name from public.sections s join public.tests t on t.id=s.test_id
         where t.slug=spec.src_test and s.slug=spec.src_section limit 1) end,
        coalesce(spec.src_section,'mixed'),spec.nq,0)
      on conflict(test_id,slug) do update set question_count=excluded.question_count
      returning id into sid;

    delete from public.questions where section_id=sid;

    if spec.src_section is null then
      with ranked as (
        select q.stem,q.options,q.correct_index,q.explanation,q.topic,q.difficulty,
          s.slug sslug, s.sort_order so,
          row_number() over (partition by s.slug order by q.position) rn
        from public.questions q
        join public.sections s on s.id=q.section_id
        join public.tests t on t.id=s.test_id
        where t.slug=spec.src_test
      )
      insert into public.questions(section_id,position,stem,options,correct_index,explanation,topic,difficulty)
      select sid, row_number() over (order by so, rn), stem, options, correct_index, explanation, topic, difficulty
      from ranked
      where (sslug='english' and rn<=3) or (sslug='reasoning' and rn<=3)
         or (sslug='quant' and rn<=2) or (sslug='ethics' and rn<=2)
      order by so, rn;
    else
      insert into public.questions(section_id,position,stem,options,correct_index,explanation,topic,difficulty)
      select sid, row_number() over (order by q.position), q.stem, q.options,
        q.correct_index, q.explanation, q.topic, q.difficulty
      from public.questions q
      join public.sections s on s.id=q.section_id
      join public.tests t on t.id=s.test_id
      where t.slug=spec.src_test and s.slug=spec.src_section
      order by q.position
      limit spec.nq;
    end if;

    select count(*) into copied from public.questions where section_id=sid;
    update public.sections set question_count=copied where id=sid;
    update public.tests set total_questions=copied where id=tid;
  end loop;
end $$;
