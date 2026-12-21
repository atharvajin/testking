import itertools
import random

themes=[
 ('books','placed in a row from left to right',['Algebra','Botany','Chemistry','Drama','Ecology','French','Geology','History','Italian','Journalism','Kinematics','Literature']),
 ('workshops','scheduled in slots 1 to 6 from earliest to latest',['Animation','Baking','Calligraphy','Design','Editing','First-aid','Gardening','Handicraft','Illustration','Journal-writing','Knitting','Lighting']),
 ('parcels','stacked from top to bottom',['Amber','Bronze','Coral','Denim','Emerald','Fuchsia','Gold','Hazel','Indigo','Jade','Khaki','Lavender']),
 ('speakers','scheduled in slots 1 to 6 from earliest to latest',['Aditi','Bilal','Chitra','Deepak','Eshan','Farah','Gauri','Harish','Ira','Jatin','Kavya','Leela']),
 ('trains','departing in slots 1 to 6 from earliest to latest',['Avani','Bhairav','Chaitra','Dakshin','Eklavya','Falgun','Gagan','Himal','Indira','Jal','Kiran','Lalit']),
 ('paintings','displayed in a row from left to right',['Autumn','Bay','Clouds','Desert','Estuary','Forest','Glacier','Harbour','Island','Jungle','Lagoon','Meadow']),
 ('projects','presented in slots 1 to 6 from earliest to latest',['Aurora','Beacon','Cedar','Delta','Echo','Flora','Grove','Halo','Iris','Juniper','Kite','Lotus']),
]
def accepts(order,clues):
    pos={name:i for i,name in enumerate(order)}
    for clue in clues:
        op,a,b,n=clue
        if op=='before' and not pos[a]<pos[b]:return False
        if op=='distance' and pos[b]-pos[a]!=n:return False
        if op=='at' and pos[a]!=n:return False
    return True

needed=TARGETS['LR']-len(POOL['LR'])
for case in range(needed):
    r=random.Random('upcoming-ordering-'+str(case))
    noun,layout,words=themes[case%len(themes)]
    names=r.sample(words,6);order=r.sample(names,len(names))
    candidates=list(itertools.permutations(names))
    pool=[]
    for i,a in enumerate(order):
        for j,b in enumerate(order):
            if i<j:
                pool.extend([['before',a,b,0],['distance',a,b,j-i]])
    r.shuffle(pool);clues=[]
    for clue in pool:
        kept=[p for p in candidates if accepts(p,[clue])]
        if len(kept)<len(candidates):
            clues.append(clue);candidates=kept
        if len(candidates)==1:break
    assert candidates==[tuple(order)]
    rendered=[]
    for op,a,b,n in clues:
        if op=='before':rendered.append(f'{a} is earlier in the stated order than {b}.')
        elif n==1:rendered.append(f'{b} is immediately after {a} in that order.')
        else:rendered.append(f'{b} is exactly {n} positions after {a} in that order.')
    context=f'Six {noun} ({", ".join(names)}) are {layout}, one per position. All uses of before and after refer to this stated order. '+ ' '.join(rendered)+' '
    why='Applying all clues gives the unique order '+', '.join(order)+'. Counting from the beginning of the stated order establishes the required position or neighbour.'
    rank=r.randrange(6);next_pos=r.randrange(5);occupant=r.randrange(6)
    left,right=sorted(r.sample(range(6),2));between=right-left-1
    queries=[
        (f'What is the position of {order[rank]}, counting from 1?',str(rank+1),[str(n) for n in range(1,7) if n!=rank+1][:4],{'op':'rank','item':order[rank]}),
        (f'Which item is immediately after {order[next_pos]}?',order[next_pos+1],[x for x in names if x not in [order[next_pos+1],order[next_pos]]],{'op':'next','item':order[next_pos]}),
        (f'Which item occupies position {occupant+1}?',order[occupant],[x for x in names if x!=order[occupant]][:4],{'op':'occupant','position':occupant}),
        (f'How many items are between {order[left]} and {order[right]}?',str(between),[str(n) for n in range(6) if n!=between][:4],{'op':'between','left':order[left],'right':order[right]}),
    ]
    for stem,answer,wrong,query in [queries[case%4]]:
        q('LR',context+stem,answer,wrong,why,'Analytical arrangement',proof={'kind':'ordering','names':names,'clues':clues,'order':order,'query':query})
