"""Build review-only starter CSVs. Never connects to Supabase or publishes data.

Full papers, sectionals and daily sets draw without replacement from new pools.
The duplicate gate also checks the existing original XAT CSVs. No live writes.
"""
import csv
import hashlib
import html
import json
import random
import runpy
import re
import unicodedata
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'data/upcoming-exams'
ratings=runpy.run_path(str(Path(__file__).parent/'difficulty.py'))
TARGETS = {'LR':196,'AR':43,'IE':50,'MATH':52,'ENG':52,'QUANT':107,'DI':15,'VERBAL':122,'GK':103}
POOL = {name: [] for name in TARGETS}
def normalized(text):
    return re.sub(r'\s+',' ',unicodedata.normalize('NFKC',text).casefold()).strip()
seen = set()
for path in (ROOT/'data/xat-practice/banks').glob('*.csv'):
    with path.open(encoding='utf-8-sig',newline='') as handle:
        seen.update(normalized(row['question']) for row in csv.DictReader(handle))

def q(section, stem, correct, wrong, explanation, topic, proof=None, source=''):
    assert len(wrong) == 4 and len(set([correct, *wrong])) == 5, stem
    assert len(explanation) > 35 and len(topic) > 2, stem
    assert normalized(stem) not in seen, 'Duplicate question: '+stem
    seen.add(normalized(stem))
    POOL[section].append(dict(question=stem, correct=correct, wrong=wrong,
        explanation=explanation, topic=topic, reference_url=source, proof=proof,pool=section,
        origin='ILoveMocks original starter draft'))

for module in sorted((Path(__file__).parent / 'content').glob('*.py')):
    runpy.run_path(str(module), init_globals={'q': q, 'POOL':POOL, 'TARGETS':TARGETS})

DEFS = [
    ('cmat', 'CMAT', 2027, 180, 4, 4, -1, [
        ('QTDI','QUANT',20), ('LR','LR',20), ('LC','VERBAL',20), ('GA','GK',20), ('IE','IE',20)]),
    ('mah-mba-cet', 'MAH MBA CET', 2027, 120, 5, 1, 0, [
        ('LR','LR',60), ('AR','AR',10), ('QA','QUANT',40), ('VARC','VERBAL',40)]),
    ('ssc-gd', 'SSC GD', 2026, 60, 4, 2, -0.25, [
        ('GIR','LR',20), ('GK','GK',20), ('MATH','MATH',20), ('ENGLISH','ENG',20)]),
]
assert {k:len(v) for k,v in POOL.items()} == TARGETS, {k:len(v) for k,v in POOL.items()}
OUT.mkdir(parents=True, exist_ok=True)
(OUT / 'banks').mkdir(exist_ok=True)
columns = ['section', 'question', 'option_a', 'option_b', 'option_c', 'option_d', 'option_e',
    'answer', 'difficulty', 'topic', 'explanation', 'question_id', 'origin', 'reference_url']
manifest, audit, review, plans = [], {}, [], []

def emit_bank(slug, name, year, options, correct_mark, wrong_mark, kind, suffix, minutes, records):
    bank_id = slug+'-'+suffix
    rows = []
    positions=[i%options for i in range(len(records))]
    random.Random('answer-positions-'+bank_id).shuffle(positions)
    for i, (section, record) in enumerate(records):
        qid = 'ILM-ORG-'+hashlib.sha256(record['question'].encode()).hexdigest()[:16]
        rng = random.Random(bank_id+qid)
        distractors = record['wrong'][:]
        rng.shuffle(distractors)
        choices = distractors[:options-1]
        index = positions[i]
        choices.insert(index, record['correct'])
        row = {key: record[key] for key in ['question', 'explanation', 'topic', 'origin', 'reference_url']}
        difficulty,rationale=ratings['rate_question'](record,slug)
        row.update(section=section, question_id=qid, answer='ABCDE'[index], difficulty=difficulty)
        row.update(dict(zip(columns[2:2+options], choices)))
        rows.append(row)
        entry = audit.setdefault(qid, dict(answer=record['correct'], question=record['question'],
            topic=record['topic'], reference_url=record['reference_url'], proof=record.get('proof'), difficulty=difficulty,difficulty_rationale=rationale,occurrences=[]))
        assert not entry['occurrences'], 'Question reused across banks: '+qid
        entry['occurrences'].append(dict(bank=bank_id, position=i+1))
    filename = f'{slug}-{year}-{suffix}.csv'
    target = OUT / 'banks' / filename
    with target.open('w', encoding='utf-8-sig', newline='') as handle:
        # Four-option files omit option_e, rather than supplying an invalid blank.
        writer = csv.DictWriter(handle, fieldnames=[c for c in columns if options == 5 or c != 'option_e'])
        writer.writeheader(); writer.writerows(rows)
    difficulty_counts=dict(Counter(row['difficulty'] for row in rows))
    manifest.append(dict(id=bank_id, file='banks/'+filename, exam_slug=slug, exam_name=name,
        exam_year=year, mock_type=kind, question_count=len(rows), duration_minutes=minutes,
        correct_mark=correct_mark, wrong_mark=wrong_mark, options=options,
        difficulty=ratings['rate_paper'](difficulty_counts), difficulty_counts=difficulty_counts,difficulty_status='provisional editorial estimate; subject review and performance calibration pending',
        section_counts=dict(Counter(row['section'] for row in rows)),
        sha256=hashlib.sha256(target.read_bytes()).hexdigest(),
        status='draft; independent subject-expert review required',
        overlap='None: separate questions in every full paper, sectional and daily set.'))
    review.append('<h2>'+html.escape(name+' '+suffix)+'</h2><p>'+str(len(rows))+' questions · '+str(minutes)+' minutes</p>')
    for row in rows:
        choices = [row[c] for c in columns[2:2+options]]
        review.append('<article><p>'+html.escape(row['question_id']+' · '+row['section'])+'</p><h3>'+html.escape(row['question']).replace('\n', '<br>')+'</h3><ol type="A">'+''.join('<li>'+html.escape(choice)+'</li>' for choice in choices)+'</ol><details><summary>Answer and explanation</summary><p>'+row['answer']+' · '+html.escape(row['explanation'])+'</p></details></article>')

def take(pool, count):
    records=POOL[pool][:count];del POOL[pool][:count]
    assert len(records)==count,(pool,count)
    return records
def write_bank(*args):
    plans.append(list(args))
for slug, name, year, minutes, options, correct_mark, wrong_mark, sections in DEFS:
    full=[]
    for section,pool,count in sections:
        di_count=(5 if slug=='cmat' else 10) if pool=='QUANT' else 0
        full.extend((section,record) for record in take(pool,count-di_count))
        if di_count:full.extend((section,record) for record in take('DI',di_count))
    write_bank(slug, name, year, options, correct_mark, wrong_mark, 'full_length', 'full-length-1', minutes, full)
    for section,pool,count in sections:
        # Sectional timing is a practice choice, not an official separate paper.
        duration = max(8, round(minutes * 20 / len(full)))
        write_bank(slug, name, year, options, correct_mark, wrong_mark, 'sectional_sprint', 'sectional-'+section.lower()+'-1', duration, [(section,r) for r in take(pool,20)])
    for day in range(5):
        records=[]
        for i in range(10):
            section,pool,_=sections[(day*10+i)%len(sections)]
            records.append((section,take(pool,1)[0]))
        write_bank(slug, name, year, options, correct_mark, wrong_mark, 'daily_practice', 'daily-'+str(day+1), max(8, round(minutes*10/len(full))), records)
assert all(not records for records in POOL.values())

# Deliberately compose introductory and challenging sets; do not achieve variety
# by assigning random labels to otherwise identical banks. Swap, never copy.
locked=set()
def require_level(plan,index,level):
    section,record=plan[-1][index]
    if ratings['rate_question'](record,plan[0])[0]==level:
        locked.add((plan[0]+'-'+plan[7],index));return
    for donor in plans:
        for j,(donor_section,candidate) in enumerate(donor[-1]):
            key=(donor[0]+'-'+donor[7],j)
            if key in locked or candidate['pool']!=record['pool'] or (candidate.get('proof') or {}).get('kind')=='reading':continue
            if ratings['rate_question'](candidate,plan[0])[0]!=level:continue
            plan[-1][index]=(section,candidate);donor[-1][j]=(donor_section,record)
            locked.add((plan[0]+'-'+plan[7],index));return
    raise AssertionError(('No separate question meets requested editorial level',plan[0],plan[7],record['pool'],level))

for plan in plans:
    if plan[6]=='sectional_sprint' and plan[-1][0][1]['pool']=='LR':
        for i in range(len(plan[-1])):require_level(plan,i,'hard')
for plan in plans:
    if plan[7]=='daily-5':
        targets={'LR':'hard','VERBAL':'hard','GK':'hard','MATH':'medium','ENG':'easy','QUANT':'medium','AR':'medium','IE':'medium'}
        for i,(_,record) in enumerate(plan[-1]):require_level(plan,i,targets[record['pool']])
for plan in plans:
    if plan[7]=='daily-1' or (plan[6]=='sectional_sprint' and plan[-1][0][1]['pool']=='QUANT'):
        for i in range(len(plan[-1])):require_level(plan,i,'easy')
for plan in plans:emit_bank(*plan)

payload = dict(version=1, reviewed_on='2026-12-21', status='private review drafts; no student mocks published',
    content_origin='Original AI-assisted ILoveMocks practice drafts. Not PYQs. No questions copied from the existing XAT banks.',
    overlap='No repeated questions across full papers, sectionals, daily sets or the existing original XAT banks.',
    question_appearances=sum(b['question_count'] for b in manifest), unique_questions=len(audit),
    content_review='AI-assisted editorial review is recorded in semantic-review.json; content-qa.py independently checks rendered numerical, arrangement and grid questions. Human examiner signoff is not claimed. Student-performance difficulty calibration is pending.',
    difficulty_method='Introductory daily sets and Quant sectionals are composed from direct questions; reasoning sectionals and final daily sets use more demanding items. Questions are swapped, never repeated. Labels are derived from the final mix: Easy = at least 60% direct and no more than 10% hard; Hard = at least 40% demanding and no more than 20% easy; otherwise Medium. Question rationales are in answer-audit.json. Editorial estimates, not empirical calibration.',
    banks=manifest)
(OUT / 'manifest.json').write_text(json.dumps(payload, indent=2)+'\n', encoding='utf8')
(OUT / 'answer-audit.json').write_text(json.dumps(audit, ensure_ascii=False, indent=2)+'\n', encoding='utf8')
local = ROOT / '.verification/upcoming-exams'
local.mkdir(parents=True, exist_ok=True)
(local / 'REVIEW.html').write_text('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Upcoming exam bank review</title><style>body{font:16px/1.6 system-ui;max-width:900px;margin:auto;padding:24px}article{border:1px solid #bbb;padding:20px;margin:24px 0}h3{font-size:18px}li{padding:6px}summary{cursor:pointer;font-weight:bold}</style><h1>Review-only starter banks</h1><p>Original practice, not PYQs. Separate questions in every bank. Difficulty labels are provisional editorial estimates; subject-expert QA and student-performance calibration are pending.</p>'+''.join(review)+'</html>', encoding='utf8')
print(json.dumps({k: payload[k] for k in ['question_appearances', 'unique_questions']}, indent=2))
