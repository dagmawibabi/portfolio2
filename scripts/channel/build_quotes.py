"""Build the /quotes data from a Telegram channel export.

    python -I -X utf8 scripts/channel/build_quotes.py <telegram result.json>

Collects posts tagged #Quotes, #MovieQuotes, #YearbookQuotes, #BabiQuotes / #MyQuotes,
#Proverbs and #Deep, splits each into quote text + attribution (author, source) + an optional
note from the owner, and skips posts whose words live only in an image.
Writes src/lib/channel/quotes.json.
"""
import json
import os
import re
import sys
from collections import Counter

sys.stdout.reconfigure(encoding='utf-8')

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'src', 'lib', 'channel', 'quotes.json')
SELF = {'@dagmawi_babi', '@dagmawj_babi', '@dagmawibabi'}

messages = json.load(open(sys.argv[1], encoding='utf-8'))['messages']

# tag -> category; the first matching rule wins
CATEGORY = [
    ({'babiquotes', 'myquotes'}, 'mine'),
    ({'moviequotes', 'movielines'}, 'movie'),
    ({'yearbookquotes'}, 'yearbook'),
    ({'proverbs', 'proverb', 'ethiopianquotes'}, 'proverb'),
    ({'quotes', 'quote', 'quotes@dagmawi_babi', 'famouslastwords'}, 'quote'),
    ({'deep'}, 'deep'),
]
SOURCE_TAGS = set().union(*(s for s, _ in CATEGORY))
# co-tags worth keeping as topics, folded into a few names
TOPICS = {
    'spiritual': 'faith', 'god': 'faith', 'religion': 'faith', 'christourwisdom': 'faith',
    'forher': 'love', 'relationship': 'love', 'relationships': 'love', 'love': 'love',
    'motivation': 'drive', 'business': 'drive', 'success': 'drive', 'inspiration': 'drive',
    'jokes': 'humour', 'memes': 'humour', 'funny': 'humour', 'fuckology': 'humour',
    'deep': 'deep',
}
# spelling variants of the same person -> one name
ALIASES = {
    'cs lewis': 'C.S. Lewis', 'c.s lewis': 'C.S. Lewis', 'c. s. lewis': 'C.S. Lewis',
    'c.h. spurgeon': 'Charles Spurgeon', 'charles h.spurgeon': 'Charles Spurgeon',
    'charles h. spurgeon': 'Charles Spurgeon', 'spurgeon': 'Charles Spurgeon',
    'friedrichnietzche': 'Friedrich Nietzsche', 'friedrich nietzche': 'Friedrich Nietzsche',
    'jcole': 'J. Cole', 'st.augstein': 'St. Augustine', 'jaron lamier': 'Jaron Lanier',
    'winnie the pooh': 'Winnie the Pooh', 'tyrion lennister': 'Tyrion Lannister',
    'dr suess': 'Dr. Seuss', 'scotts proverb': 'Scottish proverb', 'maori proverb': 'Maori proverb',
    'pearl bucket': 'Pearl S. Buck', 'moliere': 'Molière',
}
NO_AUTHOR = {'unknown', 'anonymous', 'anon', 'someone', 'idk'}
ETHIOPIC = re.compile(r'[ሀ-᎟]')
LETTER = re.compile(r'[^\W\d_]')


# ---------------------------------------------------------------- helpers (as in build.py)
def tags(m):
    return [p['text'][1:] for p in m.get('text_entities', []) if p['type'] == 'hashtag']


def reactions(m):
    return sum(r.get('count', 0) for r in m.get('reactions', []))


def has_media(m):
    return 'photo' in m or bool(m.get('media_type')) or bool(m.get('file'))


def body_text(m):
    """Post text with hashtags and the channel signature removed."""
    out = []
    for p in m.get('text_entities', []):
        t, s = p['type'], p['text']
        if t == 'hashtag' or (t == 'mention' and s.lower().replace('__', '_') in SELF):
            continue
        out.append(s)
    t = ''.join(out)
    t = re.sub(r'#\w+', '', t)  # hashtags glued to other entities
    t = re.sub(r'[ \t]+\n', '\n', t)
    return t.strip()


def letters(s):
    return len(LETTER.findall(s))


EMOJI_ONLY = re.compile(r'^[\W\d_]*$')  # no letters at all: emoji, punctuation, arrows
DASH = r'(?:--|[—–―~-]|©)'
ATTR_LINE = re.compile(rf'^\s*{DASH}\s*(?!\s)(.+?)\s*$')
ATTR_INLINE = re.compile(rf'^(.*?["”»])\s*{DASH}\s*([^"“”]{{2,80}})$')
DASH_TAIL = re.compile(r'^(.*?\S)\s+(?:--|[—–―~-])\s+([A-Z][^.!?"“”]{1,60})$')
QUOTED_LINE = re.compile(r'^["“«](.+)["”»][\W\d_]*$')
NOTE_LINE = re.compile(r'^(credits?\b|from\b|via\b|dedicated\b|\(|spoken like|story of my life)', re.I)
HANDLE_LINE = re.compile(r'^@\w{4,}$')
FROM_SERIES = re.compile(r'^from the (?:series|movie|film|show|book)\s+(.+?)\.?$', re.I)
QUOTES = '"“”«»„\''
INTRO = re.compile(r':\s*$|^(?=.*\b(quote|read|heard|another|saw|found|said)\b).*(\.\.\.|…)\s*$', re.I)
PROMO = re.compile(r'\bjoin\b.*@|\bfrom @|t\.me/|https?://|\bsubscribe\b|\bjoin this channel\b', re.I)
# captions that talk about an image rather than being the quote
COMMENTARY = re.compile(
    r"^(i\b|i'm|i’m|this|these|that|those|lol|lmao|got|here|felt|true|damn|so true|from|join|check|"
    r"love|loved|my\b|me\b|we\b|ain't|yup|yea|yes|guys|and this|and another|haha|omg|wow|finally|"
    r"some of|another|the way|for those|how do|is such|found|rock!|truman|dedicated)", re.I)
ABOUT_POST = re.compile(
    r'\b(said this|this quote|these quotes|this one|collection|gem\b|pictures|tagging|year ?book quotes|'
    r'credits to|posting u|send (them|me)|hope you enjoy|bookmarks|like this\b)', re.I)
SELF_NAME = re.compile(r'^((said )?by me|dagmawi( babi| esayas)?|babi|me|myself|yours truly)$', re.I)


def clean_author(a):
    a = a.strip().strip('.,;:!').strip()
    a = re.sub(r'^(by|from)\s+', '', a, flags=re.I)
    src = None
    m = re.match(r'^(.*?)\s*\((.+?)\)?\s*$', a)
    if m and m.group(1):
        a, src = m.group(1).strip(), m.group(2).strip()
    elif ',' in a:
        head, tail = a.split(',', 1)
        if len(head.split()) <= 4 and tail.strip():
            a, src = head.strip(), tail.strip()
    if src:
        src = re.sub(r'^(on|in|from)\s+(his|her|the)?\s*', '', src, flags=re.I)
        src = re.sub(r'^(video|book|film|movie|series|show)\s+(titled|called)\s+', '', src, flags=re.I)
        src = src.strip().strip('"“”').strip() or None
    a = re.sub(r'\s+', ' ', a)
    a = ALIASES.get(a.lower(), a)
    if a.lower() in NO_AUTHOR:
        a = ''
    return (a or None), src


def strip_quotes(s):
    s = s.strip()
    if len(s) > 1 and s[0] in QUOTES and s[-1] in QUOTES:
        s = s[1:-1].strip()
    elif s and s[0] in '"“«' and not any(c in s[1:] for c in '"”»'):
        s = s[1:].strip()
    return s


def quoted_span(lines):
    """(first, last) line of a block wrapped in quote marks, when the post has other lines too."""
    for a, l in enumerate(lines):
        if not l or l[0] not in '"“«':
            continue
        for b in range(a, len(lines)):
            if lines[b] and re.search(r'["”»][\W\d_]*$', lines[b]) and (b > a or len(lines[b]) > 1):
                if b == a and not QUOTED_LINE.match(lines[b]):
                    break
                if any(l2 for i, l2 in enumerate(lines) if (i < a or i > b)):
                    return a, b
                return None
        break
    return None


def take_attr(lines):
    """Find an attribution line or line tail. -> (body, after, author, source) or None"""
    for i, l in enumerate(lines):
        if i == 0:
            continue
        m = ATTR_LINE.match(l)
        if m and len(m.group(1)) <= 90 and letters(m.group(1)) >= 2:
            return lines[:i], lines[i + 1:], *clean_author(m.group(1))
    for i, l in enumerate(lines):
        m = ATTR_INLINE.match(l) or DASH_TAIL.match(l)
        if m and letters(m.group(2)) >= 2 and len(m.group(2).split()) <= 7:
            return lines[:i] + [m.group(1)], lines[i + 1:], *clean_author(m.group(2))
    return None


def parse(raw):
    """-> (text, author, source, note, had_quote_marks, had_attr)"""
    lines = [l.strip() for l in raw.split('\n')]
    lines = [l for l in lines if not (l and EMOJI_ONLY.match(l))]
    lines = [l for l in lines if not PROMO.search(l)]
    notes, author, source = [], None, None
    # trailing credits: a lone @handle, "Credits to ...", "From the series Fringe."
    while lines:
        last = lines[-1]
        if not last:
            lines.pop()
        elif HANDLE_LINE.match(last):
            if last.lower().replace('__', '_') not in SELF:
                notes.insert(0, 'via ' + last)
            lines.pop()
        elif FROM_SERIES.match(last) and len(lines) > 1:
            source = FROM_SERIES.match(last).group(1)
            lines.pop()
        elif NOTE_LINE.match(last) and len([l for l in lines if l]) > 1 and len(last) < 160:
            notes.insert(0, last.strip('()').strip())
            lines.pop()
        else:
            break
    while lines and not lines[0]:
        lines.pop(0)
    had_attr = False
    after = []
    found = take_attr(lines)
    if found:
        lines, after, author, src = found
        source = source or src
        had_attr = True
    # a fully quoted line among commentary ("Read a great quote today… / "…"") is the quote
    span = quoted_span(lines)
    if span:
        a, b = span
        pre = ' '.join(l for l in lines[:a] if l).rstrip(':').strip()
        post = ' '.join(l for l in lines[b + 1:] if l)
        notes = [n for n in (pre, post) if n] + notes
        lines = lines[a:b + 1]
    elif len([l for l in lines if l]) > 1 and INTRO.search(lines[0]) and len(lines[0]) < 120:
        notes.insert(0, lines.pop(0).rstrip(':').strip())
    text = '\n'.join(lines).strip()
    text = re.sub(r'\n{3,}', '\n\n', text)
    had_marks = bool(re.search(r'["“”«»]', text))
    text = strip_quotes(text)
    tail = ' '.join(l for l in after if l).strip()
    if tail:
        notes.append(tail.strip('()').strip())
    for i, n in enumerate(notes):  # "From the series Fringe. Fringe is a nice series…"
        m = re.match(r'^from the (?:series|movie|film|show|book)\s+([^.]+)\.\s*', n, re.I)
        if m:
            source = source or m.group(1).strip()
            notes[i] = n[m.end():]
    notes = [n for n in notes if letters(n) >= 3 and not re.search(r'\bjoin\b', n, re.I)]
    return text, author, source, ' · '.join(notes) or None, had_marks, had_attr


def norm(s):
    return re.sub(r'[^\w]', '', s.lower())


# ---------------------------------------------------------------- collect
quotes, skipped = [], Counter()
for m in messages:
    tg = tags(m)
    tl = {t.lower() for t in tg}
    if not tl & SOURCE_TAGS:
        continue
    cat = next(c for keys, c in CATEGORY if keys & tl)
    text, author, source, note, marks, attr = parse(body_text(m))
    media = has_media(m)
    words = len(text.split())
    if letters(text) < 12 or words < 3:
        skipped['no words (image-only, emoji, tags)'] += 1
        continue
    if ABOUT_POST.search(text):
        skipped['caption about an image'] += 1
        continue
    if media and not (marks or attr):
        # a caption on an image is usually commentary ("Felt that!"); keep it only when it reads
        # like the quote itself, and only for plain #Quotes posts
        if cat != 'quote' or words < 6 or COMMENTARY.match(text) or text.rstrip().endswith('?'):
            skipped['caption about an image'] += 1
            continue
    if cat == 'deep' and not (marks or attr):
        skipped['caption about an image'] += 1
        continue
    if words > 140:
        skipped['too long (an essay, not a quote)'] += 1
        continue
    if author and SELF_NAME.match(author):
        cat = 'mine'
    if cat == 'mine':
        author = 'Dagmawi Babi'
    if cat == 'deep':
        cat = 'quote'
    quotes.append({
        'id': m['id'],
        'date': m['date'][:10],
        'text': text,
        'by': author,
        'src': source,
        'note': note,
        'cat': cat,
        'lang': 'am' if ETHIOPIC.search(text) else 'en',
        'r': reactions(m),
        'topics': sorted({TOPICS[t] for t in tl if t in TOPICS}),
        'img': media,
    })

# reposts: keep one copy per text (the most loved, else the first)
best = {}
for q in quotes:
    k = norm(q['text'])[:160]
    if k not in best or q['r'] > best[k]['r']:
        best[k] = q
dupes = len(quotes) - len(best)
quotes = sorted(best.values(), key=lambda q: -q['id'])  # newest first

for q in quotes:  # drop empty fields to keep the JSON small
    for k in ('by', 'src', 'note', 'topics', 'img'):
        if not q[k]:
            del q[k]

json.dump({'quotes': quotes}, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('kept', len(quotes), 'duplicates', dupes, 'skipped', sum(skipped.values()), dict(skipped))
print('by category', dict(Counter(q['cat'] for q in quotes)))
print('by lang', dict(Counter(q['lang'] for q in quotes)))
print('attributed', sum(1 for q in quotes if 'by' in q))
print('top authors', Counter(q['by'] for q in quotes if 'by' in q).most_common(25))
print('bytes', os.path.getsize(OUT))
