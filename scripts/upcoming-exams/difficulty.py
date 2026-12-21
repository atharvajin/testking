"""Provisional editorial ratings, not measured student difficulty.

Rate the work needed by the question, then derive a paper label from its mix.
These ratings require subject review and later calibration against student data.
"""
EASY_NUMERIC={'Percentage amount','Ratio sharing','Mean','Profit percentage','Discount price','Simple interest','Travel time','LCM','Rectangle perimeter','Linear equation','Triangle area','Cube volume','Percentage increase','Passing a pole','Fraction addition','Table total'}
HARD_WORDS={'Tacit','Elusive','Empirical','Sporadic','Inadvertent','Inherent','Anomaly','Nuance','Vindicate','Substantiate'}
HARD_GRAMMAR={'Subjunctive','Inversion','Modifiers'}

def rate_question(record,exam_slug):
    proof=record.get('proof') or {};kind=proof.get('kind');topic=record['topic'];stem=record['question']
    if kind=='numeric':
        if proof['family']=='Data interpretation':return 'medium','Read a multi-column table and select or combine the relevant figures before calculating.'
        if proof['family'] in EASY_NUMERIC:return 'easy','A standard formula or direct calculation with the required data supplied.'
        return 'medium','Requires setting up rates, combinations, successive changes or more than one calculation.'
    if kind=='ordering':
        query=proof['query']
        direct=any(clue[0]=='distance' and (
            query['op']=='next' and clue[1]==query['item'] and clue[3]==1 or
            query['op']=='between' and {clue[1],clue[2]}=={query['left'],query['right']}
        ) for clue in proof['clues'])
        if direct:return 'easy','The requested neighbour or gap is explicitly supplied by a single clue; solving the rest of the arrangement is unnecessary.'
        if len(proof['clues'])>=6:return 'hard','Six or more interacting ordering clues must be reconciled before answering.'
        return 'medium','A short set of ordering constraints must be combined before answering.'
    if kind=='grid':return ('easy','A direct marked/blank cell swap.') if proof['operation']=='interchange' else ('medium','Track cell locations under a rotation or reflection.')
    if kind=='vocabulary':
        if proof['word'] in HARD_WORDS:return 'hard','Less common vocabulary with close conceptual distinctions; editorial estimate.'
        if proof['word'] in {'Pragmatic','Candid','Coherent','Frugal','Impartial','Prudent','Lucid','Obsolete','Viable','Conspicuous'}:return 'easy','A commonly encountered meaning with clearly distinct alternatives.'
        return ('easy','Common vocabulary in a direct meaning question.') if exam_slug=='ssc-gd' else ('medium','Competitive-exam vocabulary; context-free recall is required.')
    if kind=='grammar':
        if topic in HARD_GRAMMAR:return 'hard','Requires a less routine grammatical construction or modifier relationship.'
        if topic in {'Collocations','Gerund complements','Verb-preposition combinations','Comparatives','Superlatives','Correlative conjunctions','Usage','Infinitive complements','Verb patterns'}:return 'easy','A direct standard usage or verb-pattern rule.'
        return ('easy','A direct foundational grammar or usage rule.') if exam_slug=='ssc-gd' else ('medium','Identify the applicable grammar rule and reject competing constructions.')
    if kind=='reading':return ('easy','Recover the meaning of a term from an explicit passage context.') if 'what does' in stem.lower() else ('medium','Distinguish the author’s claim, supported inference or application from overstatements.')
    if kind=='factual-draft':
        if topic=='Constitution' and ('Which article' in stem or 'Article 32' in stem):return 'hard','Recall a specific constitutional provision rather than a broad institutional fact.'
        if topic=='SI units' and record['correct'] in {'Siemens','Weber','Tesla','Henry','Becquerel','Gray'}:return 'hard','Recall a less familiar derived unit and distinguish related physical quantities.'
        if topic in {'Geography','Basic science'}:return 'easy','Direct school-level factual recall with no multi-step inference.'
        return 'medium','Specific historical, institutional or measurement recall; subject verification required.'
    if topic in {'Directions','Turns','Letter coding','Alphabet coding','Ranks','Analogy','Classification','Ordering','Calendar reasoning','Number series','Square numbers','Recursive series','Geometric series','Letter series','Cube numbers','Alternating operations','Letter patterns','Rotation','Position patterns','Figure counting','Grid progression','Alternating patterns','Matrix rules','Spatial rotation','Reflection','Figure series','Figure transformation'}:
        return 'easy','A direct rule, simple sequence or single spatial transformation.'
    if topic in {'Scheduling puzzle','Circular arrangement','Grouping constraints','Family relationships'}:return 'medium','Combine several stated relationships in a short common-data problem.'
    if topic in {'Customer discovery','Minimum viable product','Revenue models','Startup finance','Startup ecosystem','Strategy frameworks','Activation metrics','Revenue streams'}:return 'easy','Identify a foundational business concept from an explicit example.'
    if topic in {'Percentages','Ratio','Averages','Profit and loss','Discounts','Simple interest','Speed and distance','LCM','HCF','Perimeter','Area','Linear equations','Fractions','Percentage change','Unit conversion','Loss percentage','Fractions in context','Median','Trains','Subject-verb agreement','Prepositions','Spelling','Synonyms','Antonyms','Articles','Tenses','Voice','Reported speech','Idioms','Punctuation','Comparison','Nouns','Sentence correction','One-word substitution','Conditionals','Phrasal verbs','Determiners','Reading inference'}:
        return 'easy','A foundational school-level application with the relevant information explicit.'
    return 'medium','Interpret a concept, argument or business scenario and distinguish the relevant implication.'

def rate_paper(counts):
    total=sum(counts.values());easy=counts.get('easy',0);hard=counts.get('hard',0)
    if easy/total>=0.6 and hard/total<=0.1:return 'easy'
    if hard/total>=0.4 and easy/total<=0.2:return 'hard'
    return 'medium'
