"""Build the /polls data from a Telegram channel export.

    python -I -X utf8 scripts/channel/build_polls.py <telegram result.json>

Writes src/lib/channel/polls.json: every poll the channel ran, with options, votes, the
owner's own pick, reactions, a category, and the text posts that clearly belong to it
(the post it replies to, a post sent seconds before it, the owner's replies to it).
The segment/tag/reaction helpers follow scripts/channel/build.py.
"""
import json
import os
import re
import sys
from collections import Counter
from datetime import datetime

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'src', 'lib', 'channel', 'polls.json')
SELF = {'@dagmawi_babi', '@dagmawj_babi'}

sys.stdout.reconfigure(encoding='utf-8')
messages = json.load(open(sys.argv[1], encoding='utf-8'))['messages']
by_id = {m['id']: m for m in messages}


# ---------------------------------------------------------------- helpers (as in build.py)
def flat(t):
    """A text field that may be a string or a list of strings / entity dicts."""
    return t if isinstance(t, str) else ''.join(p if isinstance(p, str) else p.get('text', '') for p in t)


def plain(m):
    return flat(m.get('text', ''))


def tags(m):
    return [p['text'][1:] for p in m.get('text_entities', []) if p['type'] == 'hashtag']


def reactions(m):
    return sum(r.get('count', 0) for r in m.get('reactions', []))


def top_emoji(m, n=3):
    rs = sorted((r for r in m.get('reactions', []) if r.get('emoji')), key=lambda r: -r.get('count', 0))
    return [r['emoji'] for r in rs[:n]]


def segments(m):
    """Message body as [kind, text, href?] runs: hashtags and the channel signature removed."""
    out = []
    for p in m.get('text_entities', []):
        t, s = p['type'], p['text']
        if t == 'hashtag':
            continue
        if t == 'mention':
            if s.lower() in SELF:
                continue
            out.append(['a', s, 'https://t.me/' + s[1:]])
        elif t == 'mention_name':
            out.append(['t', s])
        elif t == 'link':
            out.append(['a', s, s if re.match(r'^https?://', s) else 'https://' + s])
        elif t == 'text_link':
            out.append(['a', s, p.get('href', '')])
        elif t == 'email':
            out.append(['a', s, 'mailto:' + s])
        elif t == 'bold':
            out.append(['b', s])
        elif t in ('italic', 'blockquote'):
            out.append(['i', s])
        elif t in ('code', 'pre'):
            out.append(['c', s])
        else:
            out.append(['t', s])
    merged = []
    for seg in out:
        if merged and seg[0] == 't' and merged[-1][0] == 't':
            merged[-1][1] += seg[1]
        else:
            merged.append(seg)
    for seg in merged:
        if seg[0] == 't':
            seg[1] = re.sub(r'[ \t]+\n', '\n', seg[1])
            seg[1] = re.sub(r'\n{3,}', '\n\n', seg[1])
    while merged and merged[-1][0] == 't' and not merged[-1][1].strip():
        merged.pop()
    if merged and merged[-1][0] == 't':
        merged[-1][1] = merged[-1][1].rstrip()
    if merged and merged[0][0] == 't':
        merged[0][1] = merged[0][1].lstrip()
    return merged


def seg_text(segs):
    return ''.join(s[1] for s in segs)


def clip(segs, limit=520):
    """Trim a long body to roughly `limit` characters, ending on a word."""
    out, n = [], 0
    for s in segs:
        if n + len(s[1]) <= limit:
            out.append(s)
            n += len(s[1])
            continue
        room = limit - n
        if room > 40:
            cut = s[1][:room].rsplit(' ', 1)[0].rstrip(' ,.;:')
            out.append([s[0], cut + '…'] + s[2:])
        elif out:
            out[-1] = out[-1][:1] + [out[-1][1].rstrip(' ,.;:') + '…'] + out[-1][2:]
        break
    return out


def when(m):
    return datetime.fromisoformat(m['date'])


def clean_q(s):
    s = re.sub(r'#\w+', '', s)
    s = re.sub(r'@dagmawi_babi', '', s, flags=re.I)
    s = re.sub(r'[ \t]+', ' ', s)
    s = re.sub(r'\n{2,}', '\n', s)
    return s.strip()


# ---------------------------------------------------------------- categories
# Checked in order; the first that matches wins. Life is the fallback.
CATS = [
    ('games', r'^(wyr\b|would (?:you|it) rather)|trolley|pick a number|rock, papers?'
              r'|^do you$|which one feels longer|what seat would you|alé|አሌ'),
    ('faith', r'^never have|\b(god|jesus|christ|christians?|church|bible|biblical|sins?|sinful|pray|prayer|spiritual|salvation|holy'
              r'|heaven|hell|denominations?|gospel|worship|religion|religious|belief|samson|moses|noah|jonah|paul|saul'
              r'|delilah|wise men|eden|devil|exorcism|testimony|marry is|mary|lord|tattoos?)\b|አስራት|ነገር ሁሉ'),
    ('channel', r'\b(this channel|my channel|rate this|the channel|podcasts? episodes?|episodes|devlogs?|stream|my blog'
                r'|publish sooner|thumbnail|launch(?:ing)?|product launch|recommend the game|post (?:it|about|updates)'
                r'|i post|should i|did i|am i|do i|i was|was i|my (?:favorite|influence)|consider me|call me|dagmawi babi'
                r'|me as|date me|my nudes|my company|my project|ads in|showcase|unity (?:project|mural)|mural|gallery'
                r'|submissions?|community|content schedule|in the mood for|what content|feeling (?:like )?today'
                r'|photo dump|my seeds|dmed me|texted with me|talks to me|i made|my (?:self|team)|new pc|see the journey'
                r'|what (?:days|day) of the week would you like|post only once|nerd out|cheesy content|domain|'
                r'blog template|edits i\'m doing|vibe-coded|scholarxiv|which redesign|jemmo|dag going)\b'),
    ('ethiopia', r'\b(ethiopi\w*|addis|birr|cbe|telebirr|m-pesa|ethiotele|abiy|amharic|aau|astu|aastu|jimma|hawassa'
                 r'|university|college|prosperity party|pm of|running for pm|lights\?|devfest|lelit)\b|[ሀ-᎟]'),
    ('world', r'\b(russia|ukraine|israel|palestine|wagner|putin|kamala|trump|election|world cup|argentina|france|spain'
              r'|arsenal|psg|oj|global warming|capitalism|socialism|space|mars|moon|aliens?|spacex|starship|flat earther'
              r'|covid|jury|supporting\?|who\'s winning)\b'),
    ('society', r'\b(gay|lgbtq\+?|homosexual\w*|bisexual|transman|transwoman|trans\w*phobic|homophobic|gender|sexes'
                r'|sexual|pronouns|feminist|affirmative|same sex|body count|punches)\b'),
    ('tech', r'\b(ai|gpt|chatgpt|claude|openai|anthropic|grok|llm|apps?|software|code|coding|coder|cli|tui|os|linux'
             r'|windows|ios|android|swift|svelte|next ?js|stack|frontend|backend|ui|api|config|programm\w*|developers?'
             r'|dev|devs|engine|games?|factorio|minecraft|3d printing|crypto|nfts?|dapps?|ton|discord|threads|telegram'
             r'|email|gmail|editor|cursor|neuralink|tesla|rivian|cybertruck|ev|cars?|vehicle|splash screens?|assembly'
             r'|research papers|internet|social (?:media|platforms|app)|chat interface|nativechat|feature|courses?'
             r'|web|const|let|var|camel|snake|pascal|redesign|music|spotify|podcasts?|affinity|yc|cache|reddit'
             r'|fine-tuning|inference)\b'),
]
CATS = [(k, re.compile(p, re.I)) for k, p in CATS]

SPICY = re.compile(
    r'\b(dick|cum|cumming|pubes|blow ?jobs?|bj|jerk(?:s|ed)? (?:you |me )?off|nudes|p\*?orn|p\*rn|penis|vagina|nipples?'
    r'|piss|virgins?|bang your|fucking your|sex with|f@#&|feet)\b', re.I)

# options that only exist to peek at the results
PEEK = re.compile(r'^\s*(results?|🍿|\.|show results?|see results?)\s*$', re.I)


# Hand-checked fixes where the keyword rules pick the wrong shelf.
OVERRIDES = {
    'faith': [26060, 26057, 26053, 22636],
    'channel': [42459, 30876, 28967, 29741, 29743, 29744, 29746, 23011, 19322, 12316, 12246, 9974, 5464, 36176, 36177,
                28002, 27998, 26773, 24892, 20369, 20367, 18649, 18554, 17631, 14039, 12997, 5807],
    'society': [7427, 7425, 7421, 7413, 7420, 7429, 7409, 7403, 30355],
    'world': [14575, 7040],
    'tech': [24414, 22757, 22651, 42920, 42921],
    'games': [9766, 9263, 23605, 19969, 23789],
    'ethiopia': [15616, 23823],
    'life': [42175, 38877, 34017, 16727, 22454, 5583, 23603, 19142, 17623, 8102, 23268],
}
OVERRIDE = {i: k for k, ids in OVERRIDES.items() for i in ids}


def category(q, answers):
    text = q + ' \n ' + ' / '.join(answers)
    for k, rx in CATS:
        # games only look at the question wording, so "Never have I ever" answers don't drag polls in
        if rx.search(q if k == 'games' else text):
            return k
    return 'life'


# ---------------------------------------------------------------- context
NAG = re.compile(r'keep (on )?voting|kindly (vote|rate)|rate this channel|that time again', re.I)

replies = {}
for m in messages:
    r = m.get('reply_to_message_id')
    if r is not None:
        replies.setdefault(r, []).append(m)


def ctx_item(m, rel):
    return {'id': m['id'], 'date': m['date'], 'rel': rel, 's': clip(segments(m))}


def substantive(m, min_chars=30):
    return 'poll' not in m and len(seg_text(segments(m)).strip()) >= min_chars


# polls where the post sent just before is unrelated chatter
SKIP_BEFORE = {28966}
index = {m['id']: i for i, m in enumerate(messages)}


def context(m):
    out = []
    target = by_id.get(m.get('reply_to_message_id'))
    if target and substantive(target, 20):
        out.append(ctx_item(target, 'reply'))
    elif not target and m['id'] not in SKIP_BEFORE:
        i = index[m['id']]
        prev = messages[i - 1] if i else None
        if (prev and substantive(prev) and not tags(prev) and 'reply_to_message_id' not in prev
                and 0 <= (when(m) - when(prev)).total_seconds() <= 120):
            out.append(ctx_item(prev, 'before'))
    follow = [r for r in replies.get(m['id'], [])
              if substantive(r, 15) and not NAG.search(plain(r)) and 'forwarded_from' not in r
              and (when(r) - when(m)).days < 4]
    follow.sort(key=lambda r: r['id'])
    for r in follow[:2]:
        out.append(ctx_item(r, 'after'))
    return out


# ---------------------------------------------------------------- polls
polls = []
for m in messages:
    if 'poll' not in m:
        continue
    p = m['poll']
    answers = [clean_q(flat(a['text'])) or flat(a['text']).strip() for a in p['answers']]
    votes = [a['voters'] for a in p['answers']]
    total = p['total_voters']
    q = clean_q(flat(p['question']))
    item = {
        'id': m['id'],
        'date': m['date'],
        'q': q,
        'o': [[a, v] for a, v in zip(answers, votes)],
        'n': total,
        'cat': OVERRIDE.get(m['id']) or category(q, answers),
    }
    mine = [i for i, a in enumerate(p['answers']) if a.get('chosen')]
    if mine:
        item['mine'] = mine
    if sum(votes) > total:
        item['multi'] = 1
    if p.get('closed'):
        item['closed'] = 1
    peek = [i for i, a in enumerate(answers) if PEEK.match(a)]
    if peek and len(peek) < len(answers):
        item['peek'] = peek
    if SPICY.search(q + ' ' + ' '.join(answers)):
        item['spicy'] = 1
    note = segments(m)
    if seg_text(note).strip():
        item['note'] = clip(note, 300)
    r = reactions(m)
    if r:
        item['r'] = r
        item['emoji'] = top_emoji(m)
    if 'forwarded_from' in m:
        item['fwd'] = m['forwarded_from']
    ctx = context(m)
    if ctx:
        item['ctx'] = ctx
    polls.append(item)

polls.sort(key=lambda x: x['id'], reverse=True)
json.dump({'polls': polls}, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))

cats = Counter(x['cat'] for x in polls)
print(f'{len(polls)} polls, {sum(x["n"] for x in polls):,} votes, {os.path.getsize(OUT) / 1024:.0f} KB')
print('categories:', dict(cats.most_common()))
print('spicy:', sum('spicy' in x for x in polls), 'multi:', sum('multi' in x for x in polls),
      'with context:', sum('ctx' in x for x in polls), 'peek:', sum('peek' in x for x in polls))
