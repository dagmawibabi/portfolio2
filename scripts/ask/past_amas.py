"""Build src/lib/ask/past-amas.json from a Telegram channel export.

Usage:  python -I scripts/ask/past_amas.py path/to/result.json

An AMA on the channel is a post with an sma link / #AMA, followed by a run of photo posts:
each photo is a screenshot of the anonymous question and its caption is the answer. The
export doesn't include the photos, so the questions were read from the screenshots once (OCR
plus a hand-check, with the sma sender ids stripped) and live in the JSON as `questions`.
Re-running this keeps those questions for posts it already knows; new posts get an empty
list, which the page skips until questions are filled in.
"""
import json, re, sys
from datetime import datetime
from pathlib import Path

# The AMA prompts. Livestream/podcast question links and closed links that got no written answers are left out.
SESSIONS = [30230, 30600, 34649, 38097, 38717, 39981, 41686]
MAX_GAP_H = 3

out_path = Path(__file__).resolve().parents[2] / 'src/lib/ask/past-amas.json'
known = {}
if out_path.exists():
    for s_ in json.loads(out_path.read_text(encoding='utf-8'))['sessions']:
        for a in s_['answers']:
            known[a['id']] = a.get('questions', [])
data = json.load(open(sys.argv[1], encoding='utf-8'))
msgs = [m for m in data['messages'] if m['type'] == 'message']
index = {m['id']: i for i, m in enumerate(msgs)}

def text(m):
    t = m.get('text', '')
    if isinstance(t, list):
        t = ''.join(x if isinstance(x, str) else x.get('text', '') for x in t)
    return t.strip()

def prompt_of(m):
    lines = [l for l in text(m).splitlines() if not re.search(r'sma\.robi\.work|^#|^@|^•\s*$', l.strip())]
    return re.sub(r'\n{3,}', '\n\n', '\n'.join(lines)).strip()

sessions = []
for sid in SESSIONS:
    i = index[sid]
    prev = datetime.fromisoformat(msgs[i]['date'])
    answers = []
    for m in msgs[i + 1:]:
        t = datetime.fromisoformat(m['date'])
        if (t - prev).total_seconds() > MAX_GAP_H * 3600:
            break
        prev = t
        body = text(m)
        if body.endswith('@Dagmawi_Babi') or re.search(r'#\w+\s*$', body):
            break  # a regular channel post: the session is over
        if 'photo' in m and body:
            answers.append({'id': m['id'], 'date': m['date'], 'questions': known.get(m['id'], []), 'answer': body})
    sessions.append({'id': sid, 'date': msgs[i]['date'], 'prompt': prompt_of(msgs[i]), 'answers': answers})
    print(sid, len(answers))

out_path.write_text(json.dumps({'sessions': sessions[::-1]}, ensure_ascii=False, indent='\t'), encoding='utf-8')
print('wrote', out_path, sum(len(s['answers']) for s in sessions), 'answers')
