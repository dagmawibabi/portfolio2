"""Build /blogs: writing by other people that Dagmawi shared on the channel (#Blogs, #Articles,
#Substack, #Newsletters...). His own posts (#MyBlogs, #DBlogs, his blog domains) are left out.

    python -I -X utf8 scripts/channel/build_blogs.py <telegram result.json>

Each link's page is fetched once (title, description, image, author, site name, word count for a
reading-time estimate) and cached in scripts/channel/blogs_cache.json. Writes src/lib/channel/blogs.json.
"""
import html as H
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

sys.stdout.reconfigure(encoding='utf-8')
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'src', 'lib', 'channel', 'blogs.json')
CACHE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'blogs_cache.json')
UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36'
SELF = {'@dagmawi_babi', '@dagmawj_babi'}

TAGS = {'blogs', 'blog', 'articles', 'article', 'substack', 'substacks', 'newsletters', 'newsletter', 'medium'}
OWN_TAGS = {'myblogs', 'myblog', 'dblogs', 'dblog'}
OWN_HOSTS = re.compile(r'(dblogs-dusky\.vercel\.app|dagmawi\.dev|dagmawibabi\.com|substack\.com/@dagmawibabi|scholarxiv\.com)', re.I)
# posts under these tags that aren't someone else's writing (experiments, tools, listings, no link)
SKIP = {
    3319,  # his own short essay, no link
    23145,  # a product directory listing
    23946, 23950, 23975,  # NotebookLM podcast experiments
    32407,  # an emoji explainer reply
    37878,  # a browser extension
    22042, 25588,  # newsletter quotes without a link
}
# id -> topic, where tags alone don't say
TOPIC_FIX = {
    13195: 'life', 17689: 'life', 17691: 'life', 20690: 'life', 30703: 'life', 30801: 'life',
    32033: 'life', 33988: 'life', 36767: 'life', 37848: 'life', 43338: 'life', 43339: 'life',
    41053: 'life', 37013: 'life', 31061: 'life',
    19326: 'work', 24333: 'work', 30937: 'work', 32016: 'work', 34579: 'work', 35976: 'work',
    37618: 'work', 43390: 'work', 37111: 'work', 42521: 'work', 43318: 'work', 7170: 'life', 7643: 'life',
    23141: 'tech',
}

# id -> title, where the page couldn't be read or reports a generic one (Notion, X, deleted pages)
TITLE_FIX = {
    43339: '“Friends” and its consequences have been a disaster for the human race',
    42521: "Why We're Building Muse",
    37848: 'The Hug of 2026 and My Second Live-Coding Music Performance',
    35945: 'How to Code Claude Code in 200 Lines of Code',
    33988: 'On DMs: A Guide to Interacting with People on Telegram',
    31061: 'Moving Out in Addis Ababa',
    29877: 'Codenight',
    25472: 'Codenight Weekly Digest #001',
    23280: 'Building a Drag-and-Drop Widget System',
    22098: 'Graceful Degradation',
    22642: 'Reverse Engineering for Noobs',
    17822: 'Note, Feb 14: God Is Provider',
    17689: 'The Old Internet',
    17673: "Pastor Vlad's weekly newsletter",
    17397: "The World's Smallest PNG",
    16140: 'Advent of Code, Day by Day',
    16104: 'Humanity, AI, Sentience and Mathematics',
    15439: 'AI Is About to Completely Change How You Use Computers',
    14408: 'Understanding Core Web Vitals',
    13195: '6 Harsh Truths That Will Make You a Better Person',
    13190: 'Teleportation',
    12825: "Meta's Threads and the race to rival Twitter",
    17832: 'Addis Ink',
    19946: 'AI News',
}

tg_path = sys.argv[1]
messages = json.load(open(tg_path, encoding='utf-8'))['messages']
cache = json.load(open(CACHE, encoding='utf-8')) if os.path.exists(CACHE) else {}


def tags(m):
    return [p['text'][1:] for p in m.get('text_entities', []) if p['type'] == 'hashtag']


def segments(m):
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


def norm_url(u):
    return u if re.match(r'^https?://', u, re.I) else 'https://' + u


def host_of(u):
    return urllib.parse.urlparse(u).netloc.lower().replace('www.', '')


def meta(html, *names):
    # content="…" may hold apostrophes and content='…' quotes, so match each quote style on its own
    for n in names:
        key = r'(?:property|name)=["\']' + re.escape(n) + r'["\']'
        for pat in (r'<meta[^>]+' + key + r'[^>]*content="([^"]*)"', r"<meta[^>]+" + key + r"[^>]*content='([^']*)'",
                    r'<meta[^>]+content="([^"]*)"[^>]*' + key, r"<meta[^>]+content='([^']*)'[^>]*" + key):
            m = re.search(pat, html, re.I)
            if m and m.group(1).strip():
                return H.unescape(m.group(1).strip())
    return None


def words_in(html):
    body = re.search(r'<article\b.*?</article>', html, re.S | re.I)
    body = body.group(0) if body else html
    body = re.sub(r'<(script|style|nav|header|footer|noscript|svg)\b.*?</\1>', ' ', body, flags=re.S | re.I)
    text = re.sub(r'<[^>]+>', ' ', body)
    return len(re.findall(r'[A-Za-zሀ-᎟]{2,}', H.unescape(text)))


def fetch(u):
    if u in cache and not cache[u].get('err'):
        return
    rec = {}
    try:
        req = urllib.request.Request(u, headers={'User-Agent': UA, 'Accept-Language': 'en'})
        with urllib.request.urlopen(req, timeout=20) as r:
            raw = r.read(3_000_000)
            final = r.geturl()
            ctype = r.headers.get('content-type', '')
        if 'html' not in ctype:
            rec = {'final': final}
        else:
            html = raw.decode('utf-8', 'replace')
            title = meta(html, 'og:title', 'twitter:title')
            if not title:
                t = re.search(r'<title[^>]*>(.*?)</title>', html, re.S | re.I)
                title = H.unescape(t.group(1).strip()) if t else None
            img = meta(html, 'og:image', 'twitter:image', 'twitter:image:src')
            if img and img.startswith('/'):
                img = urllib.parse.urljoin(final, img)
            rec = {
                'final': final,
                'title': title,
                'desc': meta(html, 'og:description', 'description', 'twitter:description'),
                'image': img,
                'site': meta(html, 'og:site_name', 'application-name'),
                'author': meta(html, 'author', 'article:author', 'twitter:creator'),
                'words': words_in(html),
            }
    except Exception as e:
        rec = {'err': str(e)[:100]}
    cache[u] = rec
    time.sleep(0.3)


# ---------------------------------------------------------------- collect posts
posts = []
for m in messages:
    tg = tags(m)
    low = {t.lower() for t in tg}
    if not low & TAGS or low & OWN_TAGS or m['id'] in SKIP:
        continue
    links = []
    for p in m.get('text_entities', []):
        if p['type'] in ('link', 'text_link'):
            u = norm_url(p.get('href') or p['text'])
            h = host_of(u)
            if h in ('t.me', 'telegram.me') or 'linkedin.com/in/' in u:
                continue
            if u not in links:
                links.append(u)
    if any(OWN_HOSTS.search(u) for u in links):
        continue
    mentions = [p['text'] for p in m.get('text_entities', []) if p['type'] == 'mention' and p['text'].lower() not in SELF]
    posts.append({'m': m, 'tags': tg, 'low': low, 'links': links, 'mentions': mentions})

todo = sorted({u for p in posts for u in p['links']})
print('posts', len(posts), 'links', len(todo), 'to fetch', sum(1 for u in todo if u not in cache or cache[u].get('err')))
with ThreadPoolExecutor(max_workers=3) as ex:
    list(ex.map(fetch, todo))
json.dump(cache, open(CACHE, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)


# ---------------------------------------------------------------- shape entries
def clean_title(t, site):
    if not t:
        return None
    t = re.sub(r'\s+', ' ', t).strip()
    for sep in (' | ', ' — ', ' – ', ' - ', ' · '):
        if sep in t:
            head, tail = t.rsplit(sep, 1)
            if site and tail.strip().lower() in (site.lower(), host_of('https://' + site).lower()) or len(tail) < 22 and len(head) > 12:
                t = head
                break
    return t


def topic(p):
    i = p['m']['id']
    if i in TOPIC_FIX:
        return TOPIC_FIX[i]
    low = p['low']
    if low & {'newsletters', 'newsletter'}:
        return 'letters'
    if low & {'spiritual', 'gotquestions', 'god'}:
        return 'faith'
    return 'tech'


entries = []
for p in posts:
    m = p['m']
    segs = segments(m)
    links = []
    for u in p['links']:
        c = cache.get(u, {})
        site = c.get('site')
        links.append({k: v for k, v in {
            'u': c.get('final') or u, 'h': host_of(c.get('final') or u),
            't': clean_title(c.get('title'), site), 'd': c.get('desc'), 'img': c.get('image'),
            's': site, 'by': c.get('author') if c.get('author') and not re.match(r'^https?://', c.get('author', '')) else None,
            # a reading time only means something for a real article page
            'w': c.get('words') if (c.get('words') or 0) >= 180 and 'notion' not in host_of(u) else None,
        }.items() if v})
    community = 'communityshowcase' in p['low'] or bool(p['mentions'] and re.search(r'\b(by|from|written by|wrote)\b', ''.join(s[1] for s in segs), re.I))
    main = links[0] if links else {}
    entries.append({
        'id': m['id'],
        'date': m['date'],
        'title': TITLE_FIX.get(m['id']) or (None if not main.get('t') or re.match(r'^(https?://|notion\b)', main['t'], re.I) else main.get('t')),
        'links': links,
        'body': segs,
        'topic': topic(p),
        'community': community or None,
        'authors': p['mentions'] or None,
        'tags': [t for t in p['tags'] if t.lower() not in TAGS] or None,
        'r': sum(r.get('count', 0) for r in m.get('reactions', [])),
    })
entries = [{k: v for k, v in e.items() if v is not None} for e in entries]
entries.sort(key=lambda e: e['date'], reverse=True)
json.dump({'entries': entries}, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
from collections import Counter
print('entries', len(entries), Counter(e['topic'] for e in entries), 'community', sum(1 for e in entries if e.get('community')),
      'with image', sum(1 for e in entries if e['links'] and e['links'][0].get('img')),
      'with title', sum(1 for e in entries if e.get('title')),
      'fetch errors', sum(1 for u in todo if cache.get(u, {}).get('err')))
