"""Build reviewed-format CSV drafts from original authored questions; no live writes."""
import csv, hashlib, html, json, random, runpy
from collections import Counter
from pathlib import Path

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'data/xat-practice'
DEFS={
 'F':('XAT-2027-Original-Full-Length-01','full_length',95,180),
 'SV':('XAT-2027-Original-Sectional-VALR-01','sectional_sprint',20,35),
 'SD':('XAT-2027-Original-Sectional-DM-01','sectional_sprint',20,40),
 'SQ':('XAT-2027-Original-Sectional-QADI-01','sectional_sprint',20,40),
 'SG':('XAT-2027-Original-Sectional-GK-01','sectional_sprint',20,10),
 'D1':('XAT-2027-Original-Daily-Quant-01','daily_practice',10,20),
 'D2':('XAT-2027-Original-Daily-Verbal-02','daily_practice',10,15),
 'D3':('XAT-2027-Original-Daily-Decisions-03','daily_practice',10,20),
 'D4':('XAT-2027-Original-Daily-Mixed-04','daily_practice',10,20),
 'D5':('XAT-2027-Original-Daily-GK-05','daily_practice',10,5),
}
banks={key:[] for key in DEFS}
def q(bank,section,stem,correct,wrong,why,topic,context='',source=''):
 assert len(wrong)==4 and len(set([correct,*wrong]))==5,(bank,stem)
 assert len(why)>45 and len(topic)>2,(bank,stem)
 assert section in ['VALR','DM','QADI','GK']
 banks[bank].append(dict(section=section,question=(context+'\n\n' if context else '')+stem,correct=correct,wrong=wrong,explanation=why,topic=topic,reference_url=source))
for module in sorted((Path(__file__).parent/'content').glob('*.py')):
 runpy.run_path(str(module),init_globals={'q':q})
OUT.mkdir(parents=True,exist_ok=True);(OUT/'banks').mkdir(exist_ok=True)
columns=['section','question','option_a','option_b','option_c','option_d','option_e','answer','difficulty','topic','explanation','question_id','origin','reference_url']
manifest=[];seen=set();review=[];audit=[]
for bank,(name,kind,count,minutes) in DEFS.items():
 records=banks[bank];assert len(records)==count,(bank,len(records),count)
 rng=random.Random('ilovemocks-original-xat-'+bank)
 positions=list(range(5))*(count//5);rng.shuffle(positions)
 rows=[]
 for i,(record,position) in enumerate(zip(records,positions),1):
  normalized=' '.join(record['question'].lower().split());assert normalized not in seen,record['question'];seen.add(normalized)
  wrong=list(record['wrong']);rng.shuffle(wrong);wrong.insert(position,record['correct'])
  qid=f'ILM-XAT-ORG-{bank}-{i:03}'
  row={k:record[k] for k in ['section','question','topic','explanation','reference_url']}
  row.update(dict(zip(['option_a','option_b','option_c','option_d','option_e'],wrong)),answer='ABCDE'[position],difficulty='medium',question_id=qid,origin='ILoveMocks original draft')
  rows.append(row)
  audit.append({'id':qid,'bank':bank,'position':i,'section':record['section'],'answer_text':record['correct'],'reference_url':record['reference_url'],'review_status':'author draft; subject-expert QA pending'})
  review.append('<article><p>'+html.escape(name+' · '+qid+' · '+record['section'])+'</p><h2>'+html.escape(record['question']).replace('\n','<br>')+'</h2><ol type="A">'+''.join('<li>'+html.escape(option)+'</li>' for option in wrong)+'</ol><details><summary>Answer and explanation</summary><p>'+row['answer']+' · '+html.escape(record['explanation'])+'</p>'+('<a href="'+html.escape(record['reference_url'])+'">Fact-check source</a>' if record['reference_url'] else '')+'</details></article>')
 file=OUT/'banks'/(name+'.csv')
 with file.open('w',encoding='utf-8-sig',newline='') as handle:
  writer=csv.DictWriter(handle,fieldnames=columns);writer.writeheader();writer.writerows(rows)
 manifest.append({'id':bank,'file':'banks/'+file.name,'exam_slug':'xat','exam_year':2027,'mock_type':kind,'question_count':len(rows),'duration_minutes':minutes,'section_counts':dict(Counter(row['section'] for row in rows)),'difficulty':'medium','difficulty_status':'unrated default; review deferred','status':'draft; not student-published','sha256':hashlib.sha256(file.read_bytes()).hexdigest()})
assert sum(len(rows) for rows in banks.values())==225
(OUT/'manifest.json').write_text(json.dumps({'version':1,'origin':'Original AI-assisted ILoveMocks practice drafts; not official XAT questions','content_review':'Automated integrity and answer checks plus author review; independent subject-expert QA pending','difficulty_review':'Deferred by user; medium is an unrated storage default','banks':manifest},indent=2)+'\n',encoding='utf-8')
(OUT/'answer-audit.json').write_text(json.dumps(audit,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
review_html='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>ILoveMocks original XAT bank review</title><style>body{font:16px/1.65 system-ui;background:#f6f7fa;color:#172445;margin:0}main{max-width:960px;margin:auto;padding:24px}article{background:white;padding:24px;border:1px solid #d2d9e7;border-radius:10px;margin:24px 0}h2{font-size:18px;font-weight:500}li{padding:6px}summary{cursor:pointer;font-weight:700}@media print{details{display:block}article{break-after:page}}</style><main><h1>Original XAT practice — review copy</h1><p>225 unique questions in 10 banks. Medium is an unrated default. Subject-expert QA is pending. These are independently authored practice drafts, not official or previously administered papers.</p>'+''.join(review)+'</main></html>'
# Keep the review artifact local; answer-bearing CSVs remain outside public/.
local=ROOT/'.verification/xat-original-practice';local.mkdir(parents=True,exist_ok=True)
(local/'REVIEW.html').write_text(review_html,encoding='utf-8')
print(json.dumps({'banks':len(manifest),'questions':len(seen),'output':str(OUT)}))
