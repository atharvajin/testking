# Distinct target words; distractors are deliberately not alternative synonyms.
data='''
Abundant|Plentiful|Scarce;Tiny;Hidden;Temporary
Accurate|Correct|False;Careless;Distant;Costly
Ancient|Very old|Recent;Future;Brief;New
Brave|Courageous|Fearful;Lazy;Silent;Careless
Calm|Peaceful|Agitated;Noisy;Hasty;Rough
Cease|Stop|Begin;Expand;Combine;Repair
Conceal|Hide|Reveal;Measure;Carry;Purchase
Defend|Protect|Attack;Ignore;Replace;Divide
Eager|Keen|Reluctant;Doubtful;Tired;Angry
Expand|Enlarge|Shrink;Hide;Delay;Divide
Fragile|Easily broken|Unbreakable;Flexible only;Heavy only;Colourless
Genuine|Authentic|False;Imaginary;Artificial;Unrelated
Humble|Modest|Arrogant;Wealthy;Loud;Rapid
Idle|Inactive|Busy;Careful;Crowded;Difficult
Justice|Fairness|Cruelty;Secrecy;Speed;Wealth
Loyal|Faithful|Disloyal;Temporary;Expensive;Silent
Mend|Repair|Damage;Ignore;Hide;Remove
Obvious|Clear|Hidden;Doubtful;Uncertain;Unrelated
Polite|Courteous|Rude;Wealthy;Rapid;Careless
Rapid|Fast|Slow;Weak;Distant;Empty
Pragmatic|Practical|Impractical;Ornamental;Accidental;Hostile
Succinct|Concise|Long-winded;Vague;Contradictory;Secret
Tacit|Unspoken|Explicit;Noisy;Written in full;Repeated aloud
Elusive|Hard to grasp or find|Obvious;Easily captured;Permanent;Precisely measured
Altruistic|Concerned for others|Self-centred;Indifferent;Vengeful;Deceptive
Tenacious|Persistent|Easily discouraged;Indifferent;Momentary;Absent-minded
Mitigate|Make less severe|Intensify;Conceal;Celebrate;Imitate
Candid|Frank|Deceptive;Evasive;Obscure;Boastful
Coherent|Logically connected|Contradictory;Fragmented;Irrelevant;Indistinct
Ambiguous|Open to more than one interpretation|Unmistakable;Unanimous;Compulsory;Irreversible
Sceptical|Doubtful|Credulous;Certain;Indifferent;Enthusiastic without doubt
Resilient|Able to recover|Permanently damaged;Inflexible;Fragile beyond repair;Motionless
Meticulous|Very careful about details|Careless;Hasty;Indifferent;Forgetful
Redundant|Unnecessary because already supplied|Essential;Novel;Scarce;Indispensable
Lucid|Clear and understandable|Confusing;Opaque;Incoherent;Unrelated
Plausible|Apparently reasonable|Impossible by definition;Irrelevant;Proven false;Absurd
Empirical|Based on observation or experience|Based solely on speculation;Purely imaginary;Unverifiable by definition;Ceremonial
Frugal|Economical|Wasteful;Extravagant;Lavish;Reckless with money
Impartial|Unbiased|Partisan;Prejudiced;Vindictive;Favouring one side
Prudent|Cautious and sensible|Reckless;Impulsive;Wasteful;Careless
Sporadic|Occasional and irregular|Constant;Continuous;Uninterrupted;Permanent
Prolific|Producing much|Unproductive;Barren;Scarce;Inert
Obsolete|No longer in use|Current;Modern;Newly introduced;Up to date
Reconcile|Bring into agreement|Set against each other;Divide permanently;Misrepresent;Ignore
Refute|Disprove|Confirm;Repeat;Praise;Assume
Substantiate|Support with evidence|Deny without evidence;Hide;Weaken;Omit
Tentative|Provisional|Final;Irrevocable;Certain;Permanent
Inadvertent|Unintentional|Deliberate;Planned;Calculated;Purposeful
Imminent|About to happen|Long past;Impossible;Remote in time;Already completed
Inherent|Existing as an essential part|Added from outside;Entirely unrelated;Temporary by definition;Borrowed accidentally
Exacerbate|Make worse|Relieve;Soothe;Reduce;Resolve
Concur|Agree|Disagree;Conceal;Withdraw silently;Misplace
Defer|Postpone|Expedite;Complete immediately;Anticipate;Finish early
Discern|Perceive or distinguish|Ignore;Confuse deliberately;Conceal;Forget completely
Ubiquitous|Present everywhere|Rare;Absent;Confined to one place;Unknown
Anomaly|A departure from the usual pattern|A standard case;An established rule;A routine event;An exact copy
Nuance|A subtle distinction|A complete identity;A loud interruption;An obvious contradiction only;An exact duplication
Viable|Capable of working successfully|Unworkable;Impossible;Defunct;Already abandoned
Conspicuous|Easily noticed|Hidden;Unnoticeable;Obscure;Camouflaged
Vindicate|Clear from blame|Accuse;Condemn without proof;Conceal evidence;Implicate
'''
for i,line in enumerate(data.strip().splitlines()):
    word,meaning,distractors=line.split('|')
    pool='ENG' if i<20 else 'VERBAL'
    q(pool,f'Choose the closest meaning of "{word.lower()}" as used in ordinary English.',meaning,distractors.split(';'),f'In this sense, {word.lower()} means {meaning.lower()}. The other alternatives express different or opposing ideas and do not preserve that meaning.','Vocabulary',proof={'kind':'vocabulary','word':word,'meaning':meaning})
