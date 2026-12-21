from fractions import Fraction as F
from math import gcd, comb
import random

def emit(pool, family, stem, value, why, args, unit=''):
    value=F(value)
    def label(n):
        n=F(n)
        return (str(n.numerator) if n.denominator==1 else f'{n.numerator}/{n.denominator}')+unit
    offsets=[1,-1,2,-2] if value.denominator==1 else [F(1,value.denominator),-F(1,value.denominator),F(2,value.denominator),-F(2,value.denominator)]
    distractors=[value+x for x in offsets]
    if family=='Probability without replacement':
        red,blue=args;total=red+blue
        candidates=[F(red,total)**2,F(red,total),F(blue*(blue-1),total*(total-1)),
                    1-F(blue*(blue-1),total*(total-1)),F(red-1,total-1),F(1,2),F(0),F(1)]
        distractors=list(dict.fromkeys(x for x in candidates if x!=value and 0<=x<=1))[:4]
    elif family=='Remainders':
        divisor=args[2]
        distractors=list(dict.fromkeys(x for x in [*distractors,*map(F,range(divisor))]
                                      if x!=value and 0<=x<divisor))[:4]
    assert len(distractors)==4
    q(pool,stem,label(value),[label(x) for x in distractors],why,family,
      proof={'kind':'numeric','family':family,'args':args,'value':[value.numerator,value.denominator]})

def problem(pool,i,attempt):
    r=random.Random('upcoming-quant-'+pool+'-'+str(i)+'-'+str(attempt))
    # Many independent problem structures; each operand tuple is distinct.
    family=i%(30 if pool=='QUANT' else 16)
    a=r.randint(12,49);b=r.randint(3,11);c=r.randint(2,9)
    if family==0:
        p=r.choice([12,16,24,28,32,36]);base=25*a
        emit(pool,'Percentage amount',f'What is {p}% of {base}?',F(base*p,100),f'A percentage is a fraction out of 100. Here {base}×{p}/100 gives the required amount. The base is {base}, not the percentage itself.',[base,p])
    elif family==1:
        x,y=b,b+c;total=(x+y)*a
        emit(pool,'Ratio sharing',f'A fund of Rs {total} is shared in the ratio {x}:{y}. How many rupees does the smaller share receive?',a*x,f'The ratio contains {x+y} parts. Each part is worth Rs {a}, so the smaller {x}-part share receives Rs {a*x}.',[total,x,y])
    elif family==2:
        nums=[a,a+b,a+2*b,a+3*b,a+4*b]
        emit(pool,'Mean',f'Find the arithmetic mean of {", ".join(map(str,nums))}.',sum(nums)/5,f'The sum is {sum(nums)}. Divide by the five observations, giving {a+2*b}; the equally spaced middle value provides a cross-check.',nums)
    elif family==3:
        cost=20*a;p=5*b;sell=F(cost*(100+p),100)
        emit(pool,'Profit percentage',f'An item costs Rs {cost} and is sold for Rs {sell}. What is the profit percentage on cost?',p,f'Profit is selling price minus cost. Divide that difference by {cost} and multiply by 100; the result is {p}%, using cost rather than selling price as the base.',[cost,str(sell)],'%')
    elif family==4:
        marked=100*a;d=3*b
        emit(pool,'Discount price',f'A product is marked at Rs {marked}. A {d}% discount is offered. What is its selling price in rupees?',F(marked*(100-d),100),f'The buyer pays {100-d}% of the marked price. Calculate {marked}×{100-d}/100; the discount itself is not the selling price.',[marked,d])
    elif family==5:
        principal=200*a;rate=b;years=c
        emit(pool,'Simple interest',f'Calculate simple interest in rupees on Rs {principal} at {rate}% annually for {years} years.',F(principal*rate*years,100),f'For simple interest use P×R×T/100 with P={principal}, R={rate} and T={years}. Interest is not added to principal between years.',[principal,rate,years])
    elif family==6:
        speed=5*b;hours=c;dist=speed*hours
        emit(pool,'Travel time',f'A vehicle covers {dist} km at a constant {speed} km/h. How many hours does the journey take?',hours,f'Time is distance divided by speed. Here {dist}/{speed}={hours} hours; the common distance unit cancels.',[dist,speed])
    elif family==7:
        x=b*c;y=b*(c+1)
        emit(pool,'Combined work',f'A can finish a job in {x} days and B in {y} days. At constant independent rates, how many days do they take working together?',F(x*y,x+y),f'Add their daily rates 1/{x}+1/{y}, then take the reciprocal. The time is {x}×{y}/({x}+{y}); adding their times would be incorrect.',[x,y])
    elif family==8:
        x=b*c;y=b*(c+2)
        emit(pool,'LCM',f'Find the least common multiple of {x} and {y}.',x*y//gcd(x,y),f'Use LCM(x,y)×HCF(x,y)=x×y. The HCF is {gcd(x,y)}, so divide {x*y} by that number to obtain the least common multiple.',[x,y])
    elif family==9:
        length=a;width=b
        emit(pool,'Rectangle perimeter',f'A rectangular plot is {length} m long and {width} m wide. What is the length of its boundary in metres?',2*(length+width),f'A rectangle has two sides of each length. Its boundary is 2×({length}+{width})={2*(length+width)} metres; multiplying the sides would give area.',[length,width])
    elif family==10:
        x=a;coef=b;offset=c;rhs=coef*x+offset
        emit(pool,'Linear equation',f'Solve for x: {coef}x + {offset} = {rhs}.',x,f'Subtract {offset} from both sides and divide by {coef}. Substitution of x={x} gives {coef*x}+{offset}={rhs}, confirming the solution.',[coef,offset,rhs])
    elif family==11:
        base=4*a;height=2*b
        emit(pool,'Triangle area',f'A triangle has base {base} cm and perpendicular height {height} cm. What is its area in square centimetres?',F(base*height,2),f'Triangle area is half the product of its base and perpendicular height. Thus {base}×{height}/2 gives {base*height//2} square centimetres.',[base,height])
    elif family==12:
        side=([4,6,8,11,13][i//30] if pool=='QUANT' else [15,17][i//16])
        emit(pool,'Cube volume',f'A cube has edge {side} cm. What is its volume in cubic centimetres?',side**3,f'Volume of a cube equals edge cubed. Multiplying {side}×{side}×{side} gives {side**3} cubic centimetres.',[side])
    elif family==13:
        initial=10*a;increase=2*b;final=initial+increase
        emit(pool,'Percentage increase',f'A count increases from {initial} to {final}. What is the percentage increase?',F(increase*100,initial),f'The increase is {increase} on the original base {initial}. Calculate {increase}/{initial}×100; dividing by the new count would use the wrong base.',[initial,final],'%')
    elif family==14:
        distance=12*a;secs=b+5
        emit(pool,'Passing a pole',f'A train {distance} m long passes a stationary pole in {secs} seconds. What is its speed in metres per second?',F(distance,secs),f'To clear a point object, the train travels its own length. Its speed is therefore {distance}/{secs} metres per second.',[distance,secs])
    elif family==15:
        pair=([(3,7,2,9),(5,8,7,12),(11,15,4,9),(13,17,5,6)][i//30] if pool=='QUANT' else [(2,5,3,8),(4,7,1,6)][i//16])
        x,y=F(pair[0],pair[1]),F(pair[2],pair[3])
        emit(pool,'Fraction addition',f'Calculate {x} + {y} in simplest form.',x+y,f'Use a common denominator when adding fractions. The exact sum of {x} and {y} reduces to {x+y}; adding denominators directly is not valid.',[str(x),str(y)])
    elif family==16:
        n=b+2;d=c+1;terms=r.randint(12,23)
        emit(pool,'Arithmetic progression',f'An arithmetic progression starts at {n} and has common difference {d}. Find the sum of its first {terms} terms.',F(terms*(2*n+(terms-1)*d),2),f'The last term is {n+(terms-1)*d}. Multiply the number of terms {terms} by the average of the first and last terms to obtain the sum.',[n,d,terms])
    elif family==17:
        red=b;blue=c+2;total=red+blue
        probability=F(red*(red-1),total*(total-1))
        emit(pool,'Probability without replacement',f'A bag has {red} red and {blue} blue balls. Two are drawn uniformly without replacement. What is the probability that both are red?',probability,f'The probabilities of red on the first and second draws are {red}/{total} and {red-1}/{total-1}. Their product is {probability}. Without replacement, both the red count and total count decrease by one after the first red draw.',[red,blue])
    elif family==18:
        n=[7,8,10,12][i//30];k=3
        emit(pool,'Combinations',f'A committee of three is selected from {n} distinct people, with no roles assigned. How many different committees are possible?',comb(n,k),f'Order does not matter in a committee. Choose three from {n}: {n}×{n-1}×{n-2}/(3×2×1)={comb(n,k)}.',[n,k])
    elif family==19:
        x=b+1;y=c+2;s=x+y;p=x*y
        emit(pool,'Algebraic identities',f'Real numbers x and y satisfy x+y={s} and xy={p}. Find x²+y².',s*s-2*p,f'Expand (x+y)²=x²+2xy+y². Hence x²+y²={s}²−2×{p}={s*s-2*p}, without needing to identify either root separately.',[s,p])
    elif family==20:
        n=a+3;div=b+3;power=c+3
        emit(pool,'Remainders',f'What is the remainder when {n}^{power} is divided by {div}?',pow(n,power,div),f'First {n}={n//div}×{div}+{n%div}, so replace the base by {n%div}. Raising that residue to power {power} and reducing after each multiplication gives remainder {pow(n,power,div)}. A remainder must lie from 0 to {div-1}.',[n,power,div])
    elif family==21:
        speed1=3*b;speed2=3*(b+c)
        emit(pool,'Equal-distance average speed',f'A driver covers the same distance at {speed1} km/h on the outward trip and {speed2} km/h on the return. What is the average speed for the complete journey?',F(2*speed1*speed2,speed1+speed2),f'For equal distances, average speed is the harmonic mean 2uv/(u+v). Substitute {speed1} and {speed2}; their arithmetic mean would ignore unequal travel times.',[speed1,speed2])
    elif family==22:
        principal=1000*a;rate=b;years=2
        amount=F(principal*(100+rate)**2,10000)
        emit(pool,'Compound interest',f'Rs {principal} is invested for two years at {rate}% per year, compounded annually. What is the interest earned in rupees?',amount-principal,f'The amount is {principal}×(1+{rate}/100)². Subtract the original principal from this compounded amount to obtain only the interest.',[principal,rate,years])
    elif family==23:
        values=[a,2*a+b,3*a+c,4*a+b+c];target=sum(values)
        emit(pool,'Table total',f'A shop sells {values[0]}, {values[1]}, {values[2]} and {values[3]} units over four weeks. How many units are sold across all four weeks?',target,f'Add the four weekly values: {values[0]}+{values[1]}+{values[2]}+{values[3]}={target}. No averaging is needed because the question asks for the total.',values)
    elif family==24:
        price=100*a;d1=b+5;d2=c+5
        emit(pool,'Successive discounts',f'A price of Rs {price} is discounted by {d1}% and then by {d2}% on the reduced price. What is the final price in rupees?',F(price*(100-d1)*(100-d2),10000),f'The discounts apply successively, so multiply {price} by {100-d1}/100 and {100-d2}/100. Adding discount percentages would incorrectly use the original base twice.',[price,d1,d2])
    elif family==25:
        total=10*a;both=b;first=3*b+c;second=2*b+c
        emit(pool,'Two-set inclusion-exclusion',f'In a group of {total} people, {first} study French, {second} study German and {both} study both. How many study neither language?',total-first-second+both,f'The union contains {first}+{second}−{both} people because the overlap must be counted once. Subtracting the union from {total} gives the number studying neither.',[total,first,second,both])
    elif family==26:
        u=b+2;v=c+12;target=u+v;diff=v-u
        emit(pool,'Age equations',f'The sum of two siblings’ ages is {target} years and the elder is {diff} years older. How old is the younger sibling?',u,f'If the younger age is x, the elder is x+{diff}. Thus 2x+{diff}={target}, giving x={u}; the two ages are {u} and {v}.',[target,diff])
    elif family==27:
        n=b+3;rects=comb(n+1,2)*comb(c+1,2)
        emit(pool,'Grid rectangles',f'A rectangular grid has {n} columns and {c} rows of unit squares. How many axis-aligned rectangles, including squares, can be formed?',rects,f'Choose two of the {n+1} vertical grid lines and two of the {c+1} horizontal lines. The independent choices give C({n+1},2)×C({c+1},2)={rects}.',[n,c])
    elif family==28:
        p=a;units=5*b;revenue=p*units;cost=3*b*a
        emit(pool,'Revenue and profit',f'A stall sells {units} items at Rs {p} each. Its total cost for those items is Rs {cost}. What is its profit in rupees?',revenue-cost,f'Revenue is {units}×{p}=Rs {revenue}. Subtract the total cost of Rs {cost}, rather than treating revenue itself as profit.',[units,p,cost])
    else:
        x=a;y=b;z=c;target=2*(x*y+y*z+x*z)
        emit(pool,'Cuboid surface area',f'A closed rectangular box measures {x} cm by {y} cm by {z} cm. What is its total surface area in square centimetres?',target,f'Add the areas of the three different faces and double: 2×({x}×{y}+{y}×{z}+{x}×{z})={target}. All six faces are included.',[x,y,z])

for pool in ['QUANT','MATH']:
    required=TARGETS[pool]-len(POOL[pool])
    for i in range(required):
        for attempt in range(100):
            try:
                problem(pool,i,attempt)
                break
            except AssertionError as error:
                if not str(error).startswith('Duplicate question:'):raise
        else:raise AssertionError(('Could not author a separate question',pool,i))
