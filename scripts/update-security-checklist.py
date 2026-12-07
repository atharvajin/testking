"""Render the supplied checklist with evidence-backed ticks; never execute its JavaScript."""
from pathlib import Path
from datetime import datetime, timezone
import json
import re

root = Path(__file__).resolve().parents[1]
record = json.loads((root / 'security/checklist-status.json').read_text(encoding='utf-8'))
template = (root / 'security/checklist-template.html').read_text(encoding='utf-8')
steps = [s for c in record['controls'] for s in c['steps']]
assert len(record['controls']) == 20 and len(steps) == 84
assert len({s['id'] for s in steps}) == 84
assert all(s['status'] in {'done','pending','blocked','not_applicable'} for s in steps)
assert all(s['evidence'].strip() for s in steps if s['status']=='done')
state = {
 'at': int(datetime.now(timezone.utc).timestamp()*1000), 'who': 'Codex',
 's': {s['id']: True for s in steps if s['status']=='done'},
 'e': {s['id']: s['status'].replace('_',' ').title()+': '+s['evidence'] for s in steps},
 'n': {},
}
template=template.replace('SNAP mock website','ILoveMocks')
template=template.replace('snap-security-checklist-v1','ilovemocks-security-checklist-v1')
template=template.replace('Your ticks stay on this device,', 'Ticks record verified source/test work; they do not mean every control is live in production. This release awaits backup readiness. Blocked and not-applicable steps remain unticked. Your ticks stay on this device,')
needle='s: o.s && typeof o.s === "object" ? o.s : {}, n:'
assert needle in template
template=template.replace(needle,'s: o.s && typeof o.s === "object" ? o.s : {}, e: o.e && typeof o.e === "object" ? o.e : {}, n:')
needle='esc(s) + "</span></label></li>"'
assert needle in template
template=template.replace(needle,'esc(s) + \'<small class="evidence">\' + esc(state.e[sid(c,k)] || "Pending verification") + "</small></span></label></li>"')
template=template.replace('</style>','.evidence{display:block;font-size:.78rem;line-height:1.45;margin-top:5px;color:var(--muted)}\n</style>',1)
payload=json.dumps(state,ensure_ascii=False).replace('<','\\u003c')
template,n=re.subn(r'(<script id="state" type="application/json">)[\s\S]*?(</script>)',lambda m:m[1]+payload+m[2],template,count=1)
assert n==1
(root / 'security/security-checklist.html').write_text(template,encoding='utf-8')
# Keep the repository-root copy identical; it is just a convenience mirror.
(root / 'security-checklist.html').write_text(template,encoding='utf-8')
print(f"Updated checklist: {len(state['s'])}/84 steps verified; " + str(sum(all(s['status']=='done' for s in c['steps']) for c in record['controls']))+'/20 complete controls.')
