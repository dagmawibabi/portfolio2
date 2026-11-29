"""Build the /books data from a Telegram channel export.

    python -I -X utf8 scripts/channel/build_books.py <telegram result.json>

Which posts are about which book is hand-curated in books_titles.py. Covers and metadata come from
the keyless Open Library Search API, looked up once and cached in scripts/channel/books_cache.json.
Writes src/lib/channel/books.json.
"""
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

sys.stdout.reconfigure(encoding='utf-8')
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from books_titles import BOOKS, NOTES, POSTS  # noqa: E402

ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
OUT = os.path.join(ROOT, 'src', 'lib', 'channel', 'books.json')
CACHE = os.path.join(HERE, 'books_cache.json')
SELF = {'@dagmawi_babi', '@dagmawj_babi', '@dagmawi_babu'}
UA = 'portfolio-books-builder/1.0 (static site build script)'

messages = json.load(open(sys.argv[1], encoding='utf-8'))['messages']
by_id = {m['id']: m for m in messages}


# ---------------------------------------------------------------- helpers (same approach as build.py)
def tags(m):
    return [p['text'][1:] for p in m.get('text_entities', []) if p['type'] == 'hashtag']


def reactions(m):
    return sum(r.get('count', 0) for r in m.get('reactions', []))


def media(m):
    if 'photo' in m:
        return 'photo'
    return m.get('media_type') or ('file' if m.get('file') else None)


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


def words(segs):
    return len(re.findall(r'[A-Za-z0-9ሀ-᎟]', ''.join(s[1] for s in segs)))


def file_ext(m):
    fn = m.get('file_name') or ''
    e = fn.rsplit('.', 1)[-1].lower() if '.' in fn else ''
    return e if e in ('pdf', 'epub', 'mobi', 'cbr', 'cbz') else None


def plain(m):
    t = m.get('text', '')
    return t if isinstance(t, str) else ''.join(p if isinstance(p, str) else p.get('text', '') for p in t)


# Telegram handles that changed after the post went up: old -> new (as written, with the @)
RENAMED = {'@LidsVerse': '@LidiyaBokona'}


def rename_handles(segs):
    for seg in segs:
        for old, new in RENAMED.items():
            seg[1] = seg[1].replace(old, new)
            if len(seg) > 2 and seg[2]:
                seg[2] = seg[2].replace('t.me/' + old[1:], 't.me/' + new[1:])
    return segs


def post(m):
    segs = rename_handles(segments(m))
    p = {'id': m['id'], 'date': m['date'], 's': segs, 'r': reactions(m)}
    if file_ext(m):
        p['f'] = file_ext(m)
    if media(m) == 'photo':
        p['m'] = 'photo'
    return p


# ---------------------------------------------------------------- Open Library
cache = json.load(open(CACHE, encoding='utf-8')) if os.path.exists(CACHE) else {}
FIELDS = 'key,title,author_name,first_publish_year,cover_i,number_of_pages_median,subject,ratings_average,edition_count'
SUBJECT_JUNK = re.compile(
    r'(fiction, general|general|accessible book|protected daisy|in library|lending library|large type|'
    r'open library|staff picks|nyt:|new york times|reviewed|english language|translations|award|'
    r'^fiction$|^literature$|readers|textbooks|comic books, strips|translations into|long now|'
    r'bestseller|ficción|roman|novela|juvenile|internet archive|overdrive|\d{4})', re.I)


def lookup(key, b):
    title, author = b.get('q') or (b['title'], b['author'])
    ck = f'{title}|{author or ""}'
    if ck in cache and cache[ck] is not None:
        return key, cache[ck]
    params = {'title': title, 'limit': 1, 'fields': FIELDS}
    if author and not author.startswith('@'):
        params['author'] = author
    url = 'https://openlibrary.org/search.json?' + urllib.parse.urlencode(params)
    for attempt in range(3):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept': 'application/json'})
            with urllib.request.urlopen(req, timeout=30) as r:
                docs = json.load(r).get('docs', [])
            cache[ck] = docs[0] if docs else False  # False: Open Library has no match
            time.sleep(0.6)
            return key, cache[ck]
        except Exception as e:  # network hiccup: back off and retry
            print('  retry', key, e)
            time.sleep(2 + attempt * 3)
    return key, None


todo = [(k, b) for k, b in BOOKS.items() if b.get('lookup', True)]
with ThreadPoolExecutor(max_workers=2) as ex:
    results = dict(ex.map(lambda kb: lookup(*kb), todo))
json.dump(cache, open(CACHE, 'w', encoding='utf-8'), ensure_ascii=False, indent=1, sort_keys=True)


def author_ok(b, doc):
    """Open Library sometimes ranks a study guide first; keep the hit only if the author matches."""
    if b.get('trust') or not b.get('author') or b['author'].startswith('@'):
        return True
    last = b['author'].split()[-1].lower().strip('.')
    return any(last in a.lower() for a in doc.get('author_name') or [])


def meta(b, doc):
    if not doc or not author_ok(b, doc):
        if not b.get('year'):
            return None
        return {'url': None, 'cover': None, 'year': b['year'], 'pages': None, 'authors': [], 'subjects': [],
                'editions': None, 'rating': None}
    subjects = []
    for s in doc.get('subject', []) or []:
        s = re.sub(r'[\x00-\x1f].*$', '', s).strip().rstrip('.')
        if (len(s) > 32 or not s or SUBJECT_JUNK.search(s) or re.search(r'[^\x20-\x7e]| / |--', s)
                or s.lower() in ('adult', 'classic', 'classics') or s.lower() in (x.lower() for x in subjects)):
            continue
        subjects.append(s[:1].upper() + s[1:])
        if len(subjects) >= 6:
            break
    return {
        'url': 'https://openlibrary.org' + doc['key'] if doc.get('key') else None,
        'cover': f"https://covers.openlibrary.org/b/id/{doc['cover_i']}-L.jpg" if doc.get('cover_i') else None,
        'year': b.get('year', doc.get('first_publish_year')),
        'pages': doc.get('number_of_pages_median'),
        'authors': (doc.get('author_name') or [])[:3],
        'subjects': subjects,
        'editions': doc.get('edition_count'),
        'rating': round(doc['ratings_average'], 2) if doc.get('ratings_average') else None,
    }


# ---------------------------------------------------------------- assemble
AUDIO = re.compile(r'audio ?books?', re.I)
EBOOK = re.compile(r'\b(epub|pdf|here\'?s the book|uploaded|files channel|t\.me/c/)', re.I)

per_book = {k: [] for k in BOOKS}
for pid, keys in POSTS.items():
    m = by_id.get(pid)
    if not m:
        print('missing post', pid)
        continue
    for k in keys:
        per_book[k].append(m)

books = []
for k, b in BOOKS.items():
    ms = sorted(per_book[k], key=lambda m: m['date'])
    if not ms:
        print('no posts for', k)
        continue
    formats = set()
    for m in ms:
        txt = plain(m)
        tl = {t.lower() for t in tags(m)}
        if tl & {'audiobooks', 'audiobook'} or AUDIO.search(txt):
            formats.add('audio')
        if file_ext(m) or EBOOK.search(txt):
            formats.add('ebook')
    if 'formats' in b:
        formats = set(b['formats'])
    if b.get('print'):
        formats.add('print')
    posts = []
    for m in ms:
        p = post(m)
        if words(p['s']) < 8 and 'f' not in p:
            continue  # only tags, emoji or a bare photo
        posts.append(p)
    if not posts:
        print('only empty posts for', k)
        continue
    md = meta(b, results.get(k))
    entry = {
        'key': k,
        'title': b['title'],
        'author': b.get('author'),
        'kind': b.get('kind', 'book'),
        'shelf': b['shelf'],
        'status': b['status'],
        'formats': sorted(formats),
        'posts': posts,
        'meta': md,
    }
    for flag in ('fav', 'own'):
        if b.get(flag):
            entry[flag] = True
    books.append(entry)

notes = []
for pid in NOTES:
    m = by_id.get(pid)
    if not m:
        print('missing note', pid)
        continue
    p = post(m)
    if words(p['s']) < 8:
        continue
    notes.append(p)
notes.sort(key=lambda p: p['date'], reverse=True)

books.sort(key=lambda b: b['posts'][-1]['date'], reverse=True)
json.dump({'books': books, 'notes': notes}, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False,
          separators=(',', ':'))

print('books', len(books), 'comics', sum(b['kind'] == 'comic' for b in books),
      'with covers', sum(1 for b in books if b['meta'] and b['meta']['cover']),
      'with OL match', sum(1 for b in books if b['meta'] and b['meta']['url']),
      'posts', sum(len(b['posts']) for b in books), 'notes', len(notes),
      'bytes', os.path.getsize(OUT))
for b in books:
    md = b['meta'] or {}
    print(f"  {b['key']:34} {b['formats']!s:28} {md.get('year')!s:5} {'C' if md.get('cover') else '-'} "
          f"{(md.get('authors') or [''])[0][:22]:22} {md.get('subjects', [])[:3]}")
