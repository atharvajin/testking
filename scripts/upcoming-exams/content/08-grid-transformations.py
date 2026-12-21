import random

def transform(cells,op):
    if op=='clockwise':return [[cells[2-c][r] for c in range(3)] for r in range(3)]
    if op=='counterclockwise':return [[cells[c][2-r] for c in range(3)] for r in range(3)]
    if op=='half-turn':return [list(reversed(row)) for row in reversed(cells)]
    if op=='vertical reflection':return [list(reversed(row)) for row in cells]
    if op=='horizontal reflection':return list(reversed(cells))
    if op=='diagonal reflection':return [[cells[c][r] for c in range(3)] for r in range(3)]
    if op=='interchange':return [['.' if cell=='X' else 'X' for cell in row] for row in cells]
    return cells
def show(cells):return '/'.join(''.join(row) for row in cells)
ops=['clockwise','counterclockwise','half-turn','vertical reflection','horizontal reflection','diagonal reflection','interchange']
descriptions={'clockwise':'a 90-degree clockwise rotation','counterclockwise':'a 90-degree counterclockwise rotation','half-turn':'a 180-degree rotation','vertical reflection':'a reflection across the vertical centre line','horizontal reflection':'a reflection across the horizontal centre line','diagonal reflection':'a reflection across the top-left to bottom-right diagonal','interchange':'an interchange of all X and dot cells'}
for case in range(TARGETS['AR']-len(POOL['AR'])):
    r=random.Random('fresh-grid-'+str(case));op=ops[case%len(ops)]
    while True:
        cells=[[r.choice(['X','.']) for _ in range(3)] for _ in range(3)]
        answer=show(transform(cells,op))
        others=list(dict.fromkeys(show(transform(cells,x)) for x in [*ops,'unchanged'] if show(transform(cells,x))!=answer))
        if len(others)>=4:break
    r.shuffle(others)
    why=f'For {descriptions[op]}, map every cell, keeping rows in top-to-bottom order. The resulting pattern is {answer}.' if op!='interchange' else f'Every X becomes a dot and every dot becomes X, with positions unchanged. This gives {answer}; a rotation alone would move positions rather than swap their states.'
    reference='' if op=='interchange' else ' about the grid centre'
    q('AR',f'Rows of a 3×3 grid are separated by /. X is a marked cell and a dot is blank. Starting with {show(cells)}, apply {descriptions[op]}{reference}. Which grid results?',answer,others[:4],why,'Grid transformations',proof={'kind':'grid','cells':cells,'operation':op})
