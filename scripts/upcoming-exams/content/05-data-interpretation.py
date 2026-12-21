from fractions import Fraction as F

def emit(case,context,stem,answer,why,rows,operation,**extra):
    answer=F(answer)
    def label(x):return str(x.numerator) if x.denominator==1 else f'{x.numerator}/{x.denominator}'
    offsets=[F(n,answer.denominator) for n in [1,-1,2,-2]]
    q('DI',context+' '+stem,label(answer),[label(answer+x) for x in offsets],why,'Data interpretation',
      proof={'kind':'numeric','family':'Data interpretation','case':case,'args':{'rows':rows,'operation':operation,**extra},'value':[answer.numerator,answer.denominator]})

rows=[[120,150,50],[80,100,70],[50,60,100]]
context='Use this hypothetical shop table. Columns are April units, May units and price per unit in rupees: notebooks (120,150,50); folders (80,100,70); planners (50,60,100). Prices are unchanged across the two months. Ignore taxes and returns.'
april=sum(r[0] for r in rows);may=sum(r[1] for r in rows);revenue=sum(r[1]*r[2] for r in rows)
emit('shop-sales',context,'How many units were sold in May across all three products?',may,'Add the May quantities, 150+100+60=310. The prices are not needed when the question asks for the number of units.',rows,'column-total',column=1)
emit('shop-sales',context,'What was the percentage growth in total units from April to May?',F((may-april)*100,april),'April units total 250 and May units total 310. Growth is (310−250)/250×100=24%, using the April base.',rows,'growth-percent',start=0,end=1)
emit('shop-sales',context,'What was the total May revenue in rupees?',revenue,'Multiply each May quantity by its own unit price, then add: 150×50+100×70+60×100=20,500 rupees.',rows,'revenue',quantity=1,price=2)
emit('shop-sales',context,'By how many rupees did May notebook revenue exceed May planner revenue?',rows[0][1]*rows[0][2]-rows[2][1]*rows[2][2],'Notebook revenue is 150×50=7,500 rupees. Planner revenue is 60×100=6,000 rupees. Their difference is 1,500 rupees.',rows,'row-revenue-difference',first=0,second=2,quantity=1,price=2)
emit('shop-sales',context,'What was the average revenue per unit sold in May, in rupees?',F(revenue,may),'Divide the combined May revenue of 20,500 rupees by the 310 units sold. Use a quantity-weighted average, not the unweighted mean of the three prices.',rows,'weighted-price',quantity=1,price=2)

rows=[[60,80,68],[50,60,48],[40,50,40],[70,90,74]]
context='Use this hypothetical training table. Columns are January enrolment, February enrolment and February completions: Data (60,80,68); Design (50,60,48); Finance (40,50,40); Operations (70,90,74). Each person is enrolled in exactly one course. Every completion belongs to a February enrollee, with each person counted once.'
feb=sum(r[1] for r in rows);completed=sum(r[2] for r in rows)
emit('training-completions',context,'What was total February enrolment?',feb,'Add the February column: 80+60+50+90=280. January enrolment and completions measure different quantities.',rows,'column-total',column=1)
emit('training-completions',context,'How many February enrollees had not completed their course?',feb-completed,'The February enrolment total is 280 and completions total 230. Subtraction gives 50 enrollees without a recorded completion.',rows,'column-difference',first=1,second=2)
emit('training-completions',context,'What percentage of all February enrollees completed their course?',F(completed*100,feb),'Use total completions divided by total February enrolment: 230/280×100. Averaging the four course percentages without weights would give a different calculation.',rows,'column-ratio-percent',numerator=2,denominator=1)
emit('training-completions',context,'What is the ratio of Design completions to Finance completions, expressed as a fraction?',F(rows[1][2],rows[2][2]),'The relevant completion counts are 48 for Design and 40 for Finance. Their ratio is 48/40=6/5.',rows,'cell-ratio',first=[1,2],second=[2,2])
emit('training-completions',context,'How many additional February completions are needed to reach exactly a 90% overall completion rate, without changing enrolment?',F(feb*9,10)-completed,'Ninety per cent of 280 is 252 completions. With 230 already recorded, 252−230=22 additional completions are required.',rows,'target-gap',denominator=1,numerator=2,target=[9,10])

rows=[[40,20],[60,30],[50,10],[30,20]]
context='Use this hypothetical ticket table. Columns are adult tickets and child tickets sold at four counters: North (40,20); East (60,30); South (50,10); West (30,20). An adult ticket costs Rs 30 and a child ticket Rs 15 at every counter. Each ticket represents one passenger. Ignore all other fees.'
adult=sum(r[0] for r in rows);child=sum(r[1] for r in rows);revenue=adult*30+child*15
emit('ticket-counters',context,'How many adult tickets were sold in total?',adult,'Add the adult-ticket counts, 40+60+50+30=180. Child tickets are not included in that column total.',rows,'column-total',column=0)
emit('ticket-counters',context,'What was the total ticket revenue in rupees?',revenue,'There are 180 adult tickets and 80 child tickets. Revenue is 180×30+80×15=6,600 rupees.',rows,'fare-revenue',fares=[30,15])
emit('ticket-counters',context,'What was the average revenue per passenger in rupees?',F(revenue,adult+child),'Divide the total revenue of 6,600 rupees by all 260 passengers. The simple mean of the two fares would ignore the different ticket counts.',rows,'average-fare',fares=[30,15])
emit('ticket-counters',context,'With ticket counts unchanged, how many rupees less revenue would be collected if every adult fare were discounted by 10%?',F(adult*30,10),'The discount per adult ticket is 10% of 30, or 3 rupees. Multiplying by 180 adult tickets gives a revenue reduction of 540 rupees; child fares are unchanged.',rows,'fare-discount',column=0,fare=30,discount=[1,10])
emit('ticket-counters',context,'What percentage of all passengers bought child tickets?',F(child*100,adult+child),'Child passengers number 80 out of 260 in total. The required percentage is 80/260×100, rather than a percentage of adult passengers only.',rows,'passenger-percentage',column=1)
