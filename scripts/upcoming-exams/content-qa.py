"""Independent checks of the rendered CSV questions, not authoring proof values.

All checks are local. This script never connects to Supabase or publishes mocks.
Semantic review approvals are a separately recorded AI editorial review snapshot.
"""
import csv
import hashlib
import itertools
import json
import math
import re
import sys
from collections import Counter
from fractions import Fraction as F
from pathlib import Path

ROOT=Path(__file__).resolve().parents[2]
DATA=ROOT/'data/upcoming-exams'

def scalar(value):
    value=re.sub(r'(?<=[0-9]),(?=[0-9]{3}(?:[^0-9]|$))','',value)
    match=re.match(r'^(?:Rs\s*)?(-?[0-9]+(?:\.[0-9]+)?(?:/[0-9]+)?)',value.strip())
    if not match:raise AssertionError('Expected an exact numerical answer: '+value)
    return F(match[1])

def numeric(stem,family):
    numbers=re.sub(r'(?<=[0-9]),(?=[0-9]{3}(?:[^0-9]|$))','',stem)
    a=[F(n) for n in re.findall(r'[0-9]+(?:\.[0-9]+)?(?:/[0-9]+)?',numbers)]
    if family in ('Percentage amount','Percentages'):return a[0]*a[1]/100
    if family=='Ratio sharing':return a[0]*min(a[1:])/sum(a[1:])
    if family=='Ratio':return a[2]*a[0]/(a[0]+a[1])
    if family in ('Mean','Averages'):return sum(a)/len(a)
    if family in ('Profit percentage','Profit and loss'):return (a[1]-a[0])*100/a[0]
    if family in ('Discount price','Discounts'):return a[0]*(100-a[1])/100
    if family=='Simple interest':return math.prod(a)/100
    if family=='Travel time':return a[0]/a[1]
    if family in ('Combined work','Time and work'):return a[0]*a[1]/sum(a)
    if family=='LCM':return F(math.lcm(*map(int,a)))
    if family=='HCF':return F(math.gcd(*map(int,a)))
    if family in ('Rectangle perimeter','Perimeter'):return 2*sum(a)
    if family=='Linear equation':return (a[2]-a[1])/a[0]
    if family=='Linear equations':return (a[2]-a[1])/a[0]
    if family=='Triangle area':return a[0]*a[1]/2
    if family=='Area':return a[0]**2
    if family=='Cube volume':return a[0]**3
    if family in ('Percentage increase','Percentage change'):return (a[1]-a[0])*100/a[0]
    if family in ('Passing a pole','Trains','Speed and distance'):return a[0]/a[1]
    if family=='Fraction addition':return sum(a)
    if family=='Fractions':return math.prod(a)
    if family=='Arithmetic progression':return a[2]*(2*a[0]+(a[2]-1)*a[1])/2
    if family=='Probability without replacement':
        assert all(n.denominator==1 and n>=0 for n in a) and a[0]>=2
        return a[0]*(a[0]-1)/(sum(a)*(sum(a)-1))
    if family=='Combinations':
        assert 'committee of three' in stem
        return F(math.comb(int(a[0]),3))
    if family=='Algebraic identities':
        assert a[0]**2>=4*a[1], 'The stated real roots do not exist'
        return a[0]**2-2*a[1]
    if family=='Remainders':return F(pow(int(a[0]),int(a[1]),int(a[2])))
    if family=='Equal-distance average speed':return 2*a[0]*a[1]/sum(a)
    if family=='Compound interest':
        assert 'two years' in stem and 'compounded annually' in stem
        return a[0]*((1+a[1]/100)**2-1)
    if family=='Table total':return sum(a)
    if family=='Successive discounts':return a[0]*(100-a[1])*(100-a[2])/10000
    if family=='Two-set inclusion-exclusion':
        total,first,second,both=a
        assert 0<=both<=min(first,second) and max(first,second)<=total and first+second-both<=total
        return total-first-second+both
    if family=='Age equations':
        assert a[0]>=a[1]>=0
        return (a[0]-a[1])/2
    if family=='Grid rectangles':return F(math.comb(int(a[0])+1,2)*math.comb(int(a[1])+1,2))
    if family=='Revenue and profit':return a[0]*a[1]-a[2]
    if family=='Cuboid surface area':return 2*(a[0]*a[1]+a[1]*a[2]+a[0]*a[2])
    if family=='Unit conversion':return a[0]*F(5,18)
    if family=='Loss percentage':return a[0]/(1-a[1]/100)
    if family=='Fractions in context':return a[0]*(1-a[1])
    if family=='Median':return sorted(a)[len(a)//2]
    if family=='Data interpretation':
        if 'hypothetical shop table' in stem:
            rows=[[F(x) for x in row] for row in re.findall(r'\(([0-9]+),([0-9]+),([0-9]+)\)',stem)]
            assert len(rows)==3
            april=sum(r[0] for r in rows);may=sum(r[1] for r in rows);income=sum(r[1]*r[2] for r in rows)
            if 'How many units were sold' in stem:return may
            if 'percentage growth' in stem:return (may-april)*100/april
            if 'total May revenue' in stem:return income
            if 'notebook revenue exceed' in stem:return rows[0][1]*rows[0][2]-rows[2][1]*rows[2][2]
            if 'average revenue per unit' in stem:return income/may
        elif 'hypothetical training table' in stem:
            rows=[[F(x) for x in row] for row in re.findall(r'\(([0-9]+),([0-9]+),([0-9]+)\)',stem)]
            assert len(rows)==4 and 'exactly one course' in stem
            feb=sum(r[1] for r in rows);complete=sum(r[2] for r in rows)
            assert all(r[2]<=r[1] for r in rows)
            if 'total February enrolment?' in stem:return feb
            if 'had not completed' in stem:return feb-complete
            if 'What percentage of all February' in stem:return complete*100/feb
            if 'ratio of Design' in stem:return rows[1][2]/rows[2][2]
            if '90% overall' in stem:return feb*F(9,10)-complete
        elif 'hypothetical ticket table' in stem:
            rows=[[F(x) for x in row] for row in re.findall(r'\(([0-9]+),([0-9]+)\)',stem)]
            assert len(rows)==4
            adult=sum(r[0] for r in rows);child=sum(r[1] for r in rows)
            adult_fare=F(re.search(r'adult ticket costs Rs ([0-9]+)',stem)[1]);child_fare=F(re.search(r'child ticket Rs ([0-9]+)',stem)[1])
            income=adult*adult_fare+child*child_fare
            if 'adult tickets were sold' in stem:return adult
            if 'total ticket revenue' in stem:return income
            if 'average revenue per passenger' in stem:return income/(adult+child)
            if 'discounted by 10%' in stem:return adult*adult_fare/10
            if 'percentage of all passengers' in stem:return child*100/(adult+child)
    raise AssertionError('Unhandled rendered numerical question: '+family+' / '+stem)

def arrangement(stem):
    names=re.search(r'^Six [^(]+\(([^)]+)\)',stem)[1].split(', ')
    assert len(names)==len(set(names))==6
    group='('+'|'.join(map(re.escape,names))+')'
    clues=[]
    for a,b in re.findall(group+r' is earlier in the stated order than '+group+r'\.',stem):clues.append(('before',a,b,0))
    for b,a in re.findall(group+r' is immediately after '+group+r' in that order\.',stem):clues.append(('distance',a,b,1))
    for b,n,a in re.findall(group+r' is exactly ([0-9]+) positions after '+group+r' in that order\.',stem):clues.append(('distance',a,b,int(n)))
    assert len(clues)==stem.count(' in that order.')+stem.count(' is earlier in the stated order than ')
    rank=re.search(r'What is the position of '+group+r', counting from 1\?$',stem)
    occupant=re.search(r'Which item occupies position ([0-9]+)\?$',stem)
    neighbour=re.search(r'Which item is immediately after '+group+r'\?$',stem)
    between=re.search(r'How many items are between '+group+' and '+group+r'\?$',stem)
    assert sum(bool(x) for x in [rank,occupant,neighbour,between])==1
    solutions=[]
    for order in itertools.permutations(names):
        pos={x:i for i,x in enumerate(order)}
        if not all(pos[a]<pos[b] if op=='before' else pos[b]-pos[a]==n for op,a,b,n in clues):continue
        solutions.append(order)
    assert len(solutions)==1,'Arrangement must have exactly one solution'
    order=solutions[0];pos={x:i for i,x in enumerate(order)}
    if rank:answer=str(pos[rank[1]]+1)
    if occupant:answer=order[int(occupant[1])-1]
    if neighbour:answer=order[pos[neighbour[1]]+1]
    if between:answer=str(abs(pos[between[1]]-pos[between[2]])-1)
    direct=any(op=='distance' and ((neighbour and a==neighbour[1] and n==1) or (between and {a,b}=={between[1],between[2]})) for op,a,b,n in clues)
    return answer,order,direct

def grid(stem):
    text=re.search(r'Starting with ([X.]{3}/[X.]{3}/[X.]{3}), apply (.+?)\.',stem)
    assert text
    cells=text[1].split('/');operation=text[2];result=[['.']*3 for _ in range(3)]
    for r,c in itertools.product(range(3),repeat=2):
        value=cells[r][c]
        if 'counterclockwise' in operation:nr,nc=2-c,r
        elif 'clockwise' in operation:nr,nc=c,2-r
        elif '180-degree' in operation:nr,nc=2-r,2-c
        elif 'vertical centre' in operation:nr,nc=r,2-c
        elif 'horizontal centre' in operation:nr,nc=2-r,c
        elif 'diagonal' in operation:nr,nc=c,r
        elif 'interchange' in operation:nr,nc=r,c;value='.' if value=='X' else 'X'
        else:raise AssertionError('Unknown grid operation')
        result[nr][nc]=value
    return '/'.join(''.join(row) for row in result)

def main():
    manifest=json.loads((DATA/'manifest.json').read_text(encoding='utf-8'))
    audit=json.loads((DATA/'answer-audit.json').read_text(encoding='utf-8'))
    approvals=json.loads((DATA/'semantic-review.json').read_text(encoding='utf-8'))['questions']
    results=[];seen=set();counts=Counter()
    for bank in manifest['banks']:
        path=DATA/bank['file'];assert hashlib.sha256(path.read_bytes()).hexdigest()==bank['sha256']
        with path.open(encoding='utf-8-sig',newline='') as handle:rows=list(csv.DictReader(handle))
        for position,q in enumerate(rows,1):
            qid=q['question_id'];assert qid not in seen;seen.add(qid)
            options=[q['option_'+c] for c in 'abcde' if q.get('option_'+c)]
            assert len(options)==bank['options'] and len(set(options))==len(options)
            answer=options['ABCDE'.index(q['answer'])];proof=audit[qid]['proof'] or {};kind=proof.get('kind','manual')
            if kind in ('numeric','elementary'):
                family=proof.get('family',q['topic']);expected=numeric(q['question'],family)
                assert scalar(answer)==expected,(qid,family,answer,str(expected))
                assert sum(scalar(option)==expected for option in options)==1
                if family=='Probability without replacement':assert all(0<=scalar(option)<=1 for option in options)
                if family=='Remainders':
                    divisor=int(re.findall(r'[0-9]+',q['question'])[-1]);assert all(0<=scalar(option)<divisor for option in options)
                method='independent calculation from rendered question data'
            elif kind=='ordering':
                expected,order,direct=arrangement(q['question']);assert answer==expected
                assert ', '.join(order) in q['explanation']
                if direct:assert q['difficulty']=='easy'
                method='exhaustive solution of rendered English clues; query and explanation checked'
            elif kind=='grid':
                assert answer==grid(q['question'])
                assert all(re.fullmatch(r'[X.]{3}/[X.]{3}/[X.]{3}',option) for option in options)
                method='independent coordinate transformation from rendered grid'
            else:
                approved=approvals[qid]
                assert answer==approved['answer'] and hashlib.sha256(q['question'].encode()).hexdigest()==approved['question_sha256']
                assert hashlib.sha256(json.dumps(options,ensure_ascii=False,separators=(',',':')).encode()).hexdigest()==approved['options_sha256']
                assert hashlib.sha256(q['explanation'].encode()).hexdigest()==approved['explanation_sha256']
                method=approved['method']
            counts[kind]+=1
            results.append({'question_id':qid,'bank_id':bank['id'],'position':position,'answer':q['answer'],'method':method,'status':'passed'})
    assert len(results)==740 and len(manifest['banks'])==31
    report={'review_type':'AI-assisted editorial content QA plus independent executable checks; not human examiner certification','banks':31,'questions':740,'passed':740,'failed':0,'by_kind':dict(counts),'difficulty':'Provisional editorial labels; student-performance calibration remains pending','questions_reviewed':results}
    if '--check' not in sys.argv:
        out=ROOT/'.verification/upcoming-content-qa';out.mkdir(exist_ok=True,parents=True)
        (out/'content-qa-results.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
    print(json.dumps({key:value for key,value in report.items() if key!='questions_reviewed'}))

if __name__=='__main__':main()
