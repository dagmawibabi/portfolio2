"""Build the /sermons data from a Telegram channel export.

    python -I -X utf8 scripts/channel/build_sermons.py <telegram result.json> [--offline]

Sermons come from posts tagged #Sermon or #Sermons. Each YouTube link in such a post becomes one
sermon: its title and speaker are read from the line above the link ("Title by Speaker",
"Title – Speaker", "Title | Speaker"), falling back to the video's own title. Posts that carry
the sermon itself (an uploaded video or audio file) or point at another Telegram post become
sermons too, played through Telegram's post embed.

Video facts (title, channel, length, upload date, description) are read once from the YouTube
watch page and cached in scripts/channel/sermons_cache.json (pass --offline to only use the
cache). Hand fixes live in OVERRIDES below. Writes src/lib/channel/sermons.json.
"""
import json
import os
import re
import sys
import time
import unicodedata
import urllib.request
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
OUT = os.path.join(ROOT, 'src', 'lib', 'channel', 'sermons.json')
CACHE = os.path.join(HERE, 'sermons_cache.json')
SELF = {'@dagmawi_babi', '@dagmawj_babi'}
UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36'
TAGS = {'sermon', 'sermons'}

# Hand fixes, keyed by YouTube id or "tg:<post id>" / "tg:<channel>/<post id>".
TILAHUN = 'Prophet Tilahun Tsegaye'
MAMUSHA = 'Mamusha Fenta'
OVERRIDES: dict[str, dict] = {
    # speakers and titles read off the YouTube titles where the post didn't say
    'a5T2ozv2Bcs': {'speaker': 'Jonny Ardavanis'},
    'U3-BcaH0MNI': {'speaker': 'Timothy Keller'},
    'D1WEWlTldkw': {'speaker': 'Timothy Keller'},
    'neNE7pXtX24': {'speaker': 'Charles Stanley'},
    'Ygzg2c311f8': {'speaker': 'Dr. Miheret Debebe'},
    'P9jQY_VU1Eo': {'speaker': 'Vlad Savchuk'},
    'aJIAwxYFqV8': {'speaker': 'Vlad Savchuk'},
    'hb2lDzziAKg': {'speaker': 'Vlad Savchuk'},
    '2tjR9SJAV4s': {'speaker': 'Pawlos Fikadu'},
    'Q8nv2DxekLE': {'speaker': 'Prophet Zenebe Girma'},
    '2bR4fLrKO6g': {'speaker': 'Dawit Molalgn'},
    'tQXzYSCc8r4': {'speaker': TILAHUN, 'kind': 'sermon'},
    'YJ2Un_kjDpI': {'speaker': TILAHUN, 'kind': 'sermon'},
    'DwOKbIANvSs': {'speaker': TILAHUN, 'kind': 'sermon'},
    'w3owslumX6E': {'speaker': TILAHUN, 'kind': 'sermon'},
    'Qi6eB_LlMQs': {'speaker': TILAHUN, 'kind': 'sermon'},
    '6B704KW2CW4': {'speaker': TILAHUN, 'kind': 'sermon'},
    'O_uVe97MPpw': {'title': "Prophet Tilahun's testimony", 'speaker': TILAHUN, 'kind': 'testimony'},
    'v3HoWJ84qYo': {'speaker': MAMUSHA, 'kind': 'sermon'},
    'rBVmsHQhPcI': {'title': 'እየበረታ ሄደ — Part 1', 'speaker': MAMUSHA, 'kind': 'sermon'},
    '3Vk_SEJpkTY': {'title': 'እየበረታ ሄደ — Part 2', 'speaker': MAMUSHA, 'kind': 'sermon'},
    'clwG8w4j5RY': {'speaker': MAMUSHA, 'kind': 'teaching'},
    'OBBAVPjIrgg': {'title': 'እነሆ እምነታችን — መግቢያ', 'speaker': MAMUSHA, 'kind': 'teaching'},
    '-5e4M1Kf58I': {'title': 'መጽሐፍ ቅዱስ ሲባል ወደ ልብዎ ምን ይመጣል?', 'speaker': MAMUSHA, 'kind': 'trailer'},
    'tg:Mamusha_Fenta/1774': {'title': 'እነሆ እምነታችን — introduction session', 'speaker': MAMUSHA, 'kind': 'teaching'},
    'o_-qtUj5-E8': {'title': 'ከውድቀት መነሳት እንዴት ይቻላል?', 'speaker': 'Rev. Tigistu Moges', 'kind': 'sermon'},
    '_d-UiD3YXq0': {'title': 'ተቃራኒ እውነታዎች — Part 1', 'kind': 'sermon'},
    '53xvsovQbOs': {'title': 'የጠንቋዮቹ ዋና የነበረው', 'speaker': 'Kumlachew Amenu', 'kind': 'testimony'},
    'ZFTHS6FKgtk': {'title': 'እግዚአብሔር ቤቴ መጣ', 'speaker': 'Alemitu W/Yohanis', 'kind': 'testimony'},
    'Q3TCuuowm6w': {'speaker': 'Yinagu Desse', 'kind': 'testimony'},
    '3K-WYAwfwyk': {'title': 'Yishak Sedik’s testimony — Part 1', 'speaker': 'Yishak Sedik', 'kind': 'testimony'},
    'RI6Zdknh3Tk': {'title': 'Yishak Sedik’s testimony — Part 2', 'speaker': 'Yishak Sedik', 'kind': 'testimony'},
    'N6ZO23prhog': {'kind': 'teaching'},
    'tg:Dagmawi_Babi/17398': {'title': 'The Price for the Anointing', 'speaker': 'Kathryn Kuhlman'},
    'tg:Dagmawi_Babi/23881': {'title': 'Work: Is It a Blessing or a Curse?', 'speaker': 'David Pawson'},
    'tg:Dagmawi_Babi/23531': {'title': 'God doesn’t change His mind', 'untitled': True},
    'tg:Dagmawi_Babi/18746': {'title': 'A short word', 'untitled': True},
    'tg:Dagmawi_Babi/18361': {'title': 'An audio message', 'untitled': True},
    'tg:Dagmawi_Babi/5578': {'title': 'Heard this today', 'untitled': True},
    'tg:aastuecsf/6679': {'title': 'Waiting on God', 'speaker': 'AASTU ECSF'},
}

tg_path = sys.argv[1]
OFFLINE = '--offline' in sys.argv
messages = [m for m in json.load(open(tg_path, encoding='utf-8'))['messages'] if m.get('type') == 'message']


# ---------------------------------------------------------------- post helpers
def plain(m):
    t = m.get('text', '')
    return t if isinstance(t, str) else ''.join(p if isinstance(p, str) else p.get('text', '') for p in t)


def tags(m):
    return [p['text'][1:].lower() for p in m.get('text_entities', []) if p['type'] == 'hashtag']


def reactions(m):
    return sum(r.get('count', 0) for r in m.get('reactions', []))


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
        elif t == 'link':
            out.append(['a', s, s if re.match(r'^https?://', s) else 'https://' + s])
        elif t == 'text_link':
            out.append(['a', s, p.get('href', '')])
        elif t == 'bold':
            out.append(['b', s])
        elif t in ('italic', 'blockquote'):
            out.append(['i', s])
        elif t in ('code', 'pre'):
            out.append(['c', s])
        else:
            out.append(['t', s])
    # trim whitespace the removed tags leave behind
    while out and not out[-1][1].strip():
        out.pop()
    if out:
        out[-1][1] = out[-1][1].rstrip()
    while out and not out[0][1].strip():
        out.pop(0)
    # collapse runs of blank lines
    for s in out:
        s[1] = re.sub(r'\n[ \t]*\n(\s*\n)+', '\n\n', s[1])
    return out


YT = re.compile(r'(?:https?://)?(?:www\.|m\.)?(?:youtube\.com/(?:watch\?v=|live/|shorts/)|youtu\.be/)([\w-]{11})')
TME = re.compile(r'(?:https?://)?t\.me/(?!c/)([\w]+)/(\d+)')
ETHIOPIC = re.compile(r'[ሀ-፿]')


def clean_line(s):
    s = re.sub(r'#\w+', '', s)
    s = re.sub(r'^[\s•\-–▶️]+', '', s)
    return s.strip(' \t:•')


def split_speaker(title):
    """'Title by Speaker' / 'Title – Speaker' / 'Title | Speaker' -> (title, speaker)."""
    m = re.match(r'^(.+?)\s+(?:by|By|from)\s+(.+)$', title)
    if m:
        return m.group(1).strip(), m.group(2).strip()
    for sep in (' | ', ' – ', ' — '):
        if sep in title:
            a, b = title.rsplit(sep, 1)
            return a.strip(), b.strip()
    return title, None


def slug(s):
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode()
    s = re.sub(r'[^a-zA-Z0-9]+', '-', s).strip('-').lower()
    return s[:70].rstrip('-')


def kind_of(text):
    t = text.lower()
    if 'testimon' in t or 'ምስክርነት' in t:
        return 'testimony'
    if 'trailer' in t:
        return 'trailer'
    if 'lecture' in t or 'bible study' in t:
        return 'teaching'
    return 'sermon'


# ---------------------------------------------------------------- YouTube facts
cache = json.load(open(CACHE, encoding='utf-8')) if os.path.exists(CACHE) else {}


def unescape(s):
    return json.loads('"' + s + '"')


def fetch(vid):
    if vid in cache or OFFLINE:
        return
    req = urllib.request.Request(
        f'https://www.youtube.com/watch?v={vid}&hl=en', headers={'User-Agent': UA, 'Accept-Language': 'en'}
    )
    for attempt in range(3):
        try:
            html = urllib.request.urlopen(req, timeout=25).read().decode('utf-8', 'replace')
            break
        except Exception as e:  # noqa: BLE001
            if attempt == 2:
                print('  ! youtube', vid, e)
                return
            time.sleep(2)

    def grab(pat):
        m = re.search(pat, html)
        return unescape(m.group(1)) if m else None

    title = grab(r'"videoDetails":\{"videoId":"[\w-]{11}","title":"((?:[^"\\]|\\.)*)"')
    if not title:
        print('  ! no details', vid)
        cache[vid] = None
        return
    cache[vid] = {
        'title': title,
        'channel': grab(r'"author":"((?:[^"\\]|\\.)*)"'),
        'len': int(grab(r'"lengthSeconds":"(\d+)"') or 0) or None,
        'views': int(grab(r'"viewCount":"(\d+)"') or 0) or None,
        'published': (grab(r'"publishDate":"([^"]+)"') or '')[:10] or None,
        'desc': grab(r'"shortDescription":"((?:[^"\\]|\\.)*)"'),
    }


# ---------------------------------------------------------------- read the posts
posts = [m for m in messages if TAGS & set(tags(m))]
items = []
for m in posts:
    text = plain(m)
    lines = text.split('\n')
    post = {'id': m['id'], 'date': m['date'], 's': segments(m), 'r': reactions(m)}
    found = False
    last_title = None
    for i, line in enumerate(lines):
        yt = YT.search(line)
        tme = TME.search(line)
        if not yt and not tme:
            c = clean_line(line)
            if c and not c.startswith('@'):
                last_title = c
            continue
        found = True
        before = clean_line(line[: (yt or tme).start()])
        part = re.match(r'^(Part\s*\d+)', before, re.I)
        posted = last_title
        if before and not part:
            posted = before
        if posted and part:
            posted = f'{posted} — {part.group(1).title()}'
        if yt:
            items.append({'src': 'yt', 'yt': yt.group(1), 'posted': posted, 'post': post, 'text': text})
        elif tme.group(1).lower() != 'dagmawi_babi':
            items.append(
                {'src': 'tg', 'tg': f'{tme.group(1)}/{tme.group(2)}', 'posted': posted, 'post': post, 'text': text}
            )
    if not found and m.get('media_type') in ('video_file', 'audio_file'):
        first = clean_line(lines[0]) if lines else ''
        # a first line that names the message, not one that reacts to it
        named = first if re.search(r'[A-Za-zሀ-፿]{3}', first) and len(first) < 90 and not re.search(
            r'(heard|THIS|Amen|God doesn)', first) else None
        items.append({
            'src': 'tg', 'tg': f'Dagmawi_Babi/{m["id"]}', 'posted': named, 'post': post, 'text': text,
            'media': 'audio' if m['media_type'] == 'audio_file' else 'video', 'dur': m.get('duration_seconds'),
        })

print(f'{len(posts)} posts -> {len(items)} sermons')
with ThreadPoolExecutor(6) as ex:
    list(ex.map(fetch, sorted({it['yt'] for it in items if it['src'] == 'yt'})))
json.dump(cache, open(CACHE, 'w', encoding='utf-8'), ensure_ascii=False, indent=1, sort_keys=True)

# ---------------------------------------------------------------- shape the sermons
out, seen = [], {}
for it in items:
    ref = it['yt'] if it['src'] == 'yt' else 'tg:' + it['tg']
    meta = cache.get(it['yt']) if it['src'] == 'yt' else None
    posted = it['posted']
    # a long line above the link is the post talking, not a title
    if posted and len(posted) > 80:
        head = re.split(r'\s+[-–]\s+|[.!?]\s', posted)[0].strip()
        posted = head if 4 <= len(head) <= 80 else None
    if posted and posted.lower() in ('trailer',):
        posted = None
    title, speaker = split_speaker(posted) if posted else (None, None)
    if not title and meta:
        title, speaker2 = split_speaker(meta['title'])
        speaker = speaker or speaker2
    title = title or ('An audio message' if it.get('media') == 'audio' else 'A message shared on the channel')
    o = {
        'title': title,
        'speaker': speaker,
        'kind': kind_of((posted or '') + ' ' + ((meta or {}).get('title') or '')),
        'lang': 'am' if ETHIOPIC.search(title + ' ' + ((meta or {}).get('title') or '')) else 'en',
        'yt': it.get('yt'),
        'tg': it.get('tg'),
        'media': it.get('media') or 'video',
        'yt_title': meta and meta['title'],
        'channel': meta and meta['channel'],
        'len': (meta and meta['len']) or it.get('dur'),
        'views': meta and meta['views'],
        'published': meta and meta['published'],
        'desc': meta and (meta['desc'] or '')[:1200] or None,
        'post': it['post'],
    }
    o.update(OVERRIDES.get(ref, {}))
    o.setdefault('untitled', False)
    if ETHIOPIC.search(o['title'] + ' ' + (o['yt_title'] or '')):
        o['lang'] = 'am'
    if o['speaker'] and re.match(r'^Part\s*\d', o['speaker'], re.I):
        o['title'], o['speaker'] = f"{o['title']} — {o['speaker'].title()}", None
    ident = (o['yt'] or o['tg'].split('/')[-1]).lower().strip('-_')
    if o['untitled']:
        base = f'clip-{ident}'
    elif ETHIOPIC.search(o['title']):
        # Amharic titles don't slug: name it by speaker and video id
        base = (slug(o['speaker']) + '-' if o['speaker'] and not ETHIOPIC.search(o['speaker']) else '') + ident
    else:
        base = slug(o['title'] + (' ' + o['speaker'] if o['speaker'] else ''))
    key = base
    while key in seen:
        key = f'{base}-{len([k for k in seen if k.startswith(base)]) + 1}'
    seen[key] = 1
    o['key'] = key
    out.append(o)

out.sort(key=lambda o: o['post']['date'], reverse=True)
json.dump({'sermons': out}, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('wrote', OUT)
for o in out:
    print(f"  {o['key'][:44]:44} | {o['title'][:40]:40} | {(o['speaker'] or '')[:24]:24} | {o['kind']:9} | {o['lang']} | {o['len']}")
