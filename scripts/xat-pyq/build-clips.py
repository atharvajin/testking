"""Rebuild source clips from user-supplied PDFs. Requires PyMuPDF and Pillow."""
import sys,re,csv,json,bisect,hashlib,io,argparse
from pathlib import Path
import pymupdf as fitz
from PIL import Image, ImageChops
parser=argparse.ArgumentParser();parser.add_argument('--source-dir',type=Path,required=True,help='Folder with XAT-2020.pdf through XAT-2024.pdf');args=parser.parse_args()
OUT=Path('data/xat-pyq')
asset_root=Path('public/question-assets/xat');asset_root.mkdir(parents=True,exist_ok=True)
manifest=[]
for year in range(2020,2025):
 doc=fitz.open(args.source_dir/f'XAT-{year}.pdf');text='';lines=[];page_starts=[]
 for pi,page in enumerate(doc):
  page_starts.append(len(text))
  for b in page.get_text('dict')['blocks']:
   for line in b.get('lines',[]):
    value=''.join(s['text'] for s in line['spans'])
    lines.append((len(text),len(text)+len(value),pi,fitz.Rect(line['bbox']),value));text+=value+'\n'
  text+='\n'
 starts=[line[0] for line in lines]
 marks=list(re.finditer(r'Q\.\s*(\d+)\b' if year==2020 else r'Question Number\s*:\s*(\d+)\b',text))
 contexts={}
 if year==2020:
  for g in re.finditer(r'Comprehension\s*:(.*?)SubQuestion No\s*:\s*\d+\s*',text,re.S):
   nxt=next((i for i,m in enumerate(marks) if m.start()>=g.end()),None)
   if nxt is not None:contexts[nxt]=(g.start(1),g.start()+g[0].index('SubQuestion'))
 else:
  for g in re.finditer(r'Question Numbers\s*:\s*\(\s*(\d+)\s+to\s+(\d+)\s*\)(.*?)(?=Sub questions)',text,re.S|re.I):
   for n in range(int(g[1]),int(g[2])+1):contexts[n]=(g.start(3),g.end(3))
 def clips(begin,end,start_after=False):
  # Exclude source footer/header printing, but never crop to extracted text:
  # the empty-looking space may contain a formula or an embedded diagram.
  first=lines[max(0,bisect.bisect_right(starts,begin)-1)]
  stop_index=bisect.bisect_right(starts,end)-1
  finish=lines[max(0,stop_index)]
  out=[]
  for pi in range(first[2],finish[2]+1):
   page=doc[pi];y0=max(4,first[3].y1+1 if start_after else first[3].y0) if pi==first[2] else 4
   y1=min(page.rect.height-4,finish[3].y0-2 if end<len(text)-1 else page.rect.height-4) if pi==finish[2] else page.rect.height-4
   if y1-y0<8:continue
   rect=fitz.Rect(18,y0,page.rect.width-18,y1)
   pix=page.get_pixmap(matrix=fitz.Matrix(2,2),clip=rect,alpha=False)
   im=Image.frombytes('RGB',[pix.width,pix.height],pix.samples)
   bounds=ImageChops.difference(im,Image.new('RGB',im.size,'white')).convert('L').point(lambda p:255 if p>35 else 0).getbbox()
   if not bounds:continue
   im=im.crop((0,max(0,bounds[1]-12),im.width,min(im.height,bounds[3]+12)))
   data=io.BytesIO();im.save(data,'WEBP',lossless=True,method=0);content=data.getvalue()
   digest=hashlib.sha256(content).hexdigest();folder=asset_root/str(year);folder.mkdir(exist_ok=True)
   path=folder/f'{digest}.webp'
   if not path.exists():path.write_bytes(content)
   out.append({'token':f'[[xat-image:{year}/{digest}.webp:{im.width}:{im.height}]]','src':'/'+path.as_posix().removeprefix('public/'),'width':im.width,'height':im.height,'page':pi+1,'clip':[round(v,2) for v in rect]})
  return out
 rows=list(csv.DictReader((OUT/'banks'/f'XAT-{year}-PYQ.csv').open(encoding='utf-8-sig')))
 row_index=0
 for i,m in enumerate(marks):
  n=int(m[1]);end=marks[i+1].start() if i+1<len(marks) else len(text)
  block=text[m.end():end]
  tail=re.search(r'Comprehension\s*:|Question Id\s*:\s*\d+\s+Sub Question Shuffling|Question Numbers\s*:|Enable Mark as Answered|Is this Group for Examiner|Is Section Default',block)
  if tail:end=m.end()+tail.start();block=text[m.end():end]
  if not re.search(r'Options\s*:?' if year==2020 else r'Options\s*:',block):continue
  row=rows[row_index];row_index+=1
  assert int(row['source_question_number'])==n,(year,n,row)
  context=contexts.get(i if year==2020 else n);segments=[]
  if context:segments+=clips(*context)
  # Remove platform metadata; question images begin at the actual question content.
  meta=re.match(r'\s*Question Id\s*:.*?Minimum Instruction Time\s*:\s*0',block,re.S)
  start=m.end()+meta.end() if meta else m.start()
  segments+=clips(start,end,start_after=bool(meta))
  assert segments,(year,n)
  prefix=row['question'].split('[[xat-image:')[0]
  row['question']=prefix+'\n'.join(s['token'] for s in segments)
  manifest.append({'year':year,'section':row['section'],'source_number':n,'segments':segments})
 assert row_index==len(rows),(year,row_index,len(rows))
 with (OUT/'banks'/f'XAT-{year}-PYQ.csv').open('w',encoding='utf-8-sig',newline='') as f:
  w=csv.DictWriter(f,fieldnames=list(rows[0]));w.writeheader();w.writerows(rows)
 print(year,len(rows),'rendered',flush=True)
(OUT/'image-manifest.json').write_text(json.dumps(manifest,indent=2),encoding='utf-8')
print('Unique assets',len(list(asset_root.rglob('*.webp'))),'bytes',sum(f.stat().st_size for f in asset_root.rglob('*.webp')))
