"""Find a playable YouTube video for every song on /music.

    python -I -X utf8 scripts/channel/build_youtube.py [--export <telegram result.json>] [--offline] [--report path.tsv]

Most songs on the channel are the popular version of a song, so YouTube's top search results
for "title artist" usually hold it. For each song without a YouTube link in its posts, the
first results are scored on how well their title and channel match the song's title and
artist, how close their length is to the posted audio file, and red flags (reactions, karaoke,
nightcore, hour-long loops...). Confident matches are kept automatically.

Each search also carries the context of the posts: their hashtags. Tags that name a show, film or
franchise (#PowerRangers, #ShrekSoundTracks, #BlackPanther2) are added to the query, category tags
become words (#ThemeSongs -> "theme song", #Covers -> "cover"), and an artist tag fills in a missing
artist. Tags naming other songs or artists in the same post are left out. The tags are read from
the Telegram export (--export) and kept in scripts/channel/youtube_context.json for later runs.

Songs posted as audio saved from YouTube keep the video id in their file name; when that video is
still up and embeddable it is used as is, ahead of any search.

Hand-made decisions live in scripts/channel/youtube_overrides.json:
    { "<song key>": "<videoId>" }  -> use this video
    { "<song key>": null }         -> no video (a friend's song, not a song, not on YouTube)
They always win over the automatic match.

Search results are cached in scripts/channel/youtube_cache.json (pass --offline to only use
the cache). Writes src/lib/channel/music_youtube.json: { "<song key>": { id, title, channel } }.
"""
import json
import math
import os
import re
import sys
import threading
import time
import unicodedata
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from difflib import SequenceMatcher

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
SONGS = os.path.join(ROOT, 'src', 'lib', 'channel', 'music.json')
OUT = os.path.join(ROOT, 'src', 'lib', 'channel', 'music_youtube.json')
CACHE = os.path.join(HERE, 'youtube_cache.json')
OVERRIDES = os.path.join(HERE, 'youtube_overrides.json')
CONTEXT = os.path.join(HERE, 'youtube_context.json')
UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36'

OFFLINE = '--offline' in sys.argv
REPORT = sys.argv[sys.argv.index('--report') + 1] if '--report' in sys.argv else None
EXPORT = sys.argv[sys.argv.index('--export') + 1] if '--export' in sys.argv else None

songs = json.load(open(SONGS, encoding='utf-8'))['songs']
cache = json.load(open(CACHE, encoding='utf-8')) if os.path.exists(CACHE) else {}
overrides = json.load(open(OVERRIDES, encoding='utf-8')) if os.path.exists(OVERRIDES) else {}
lock = threading.Lock()

# what each song post says beyond its text: its hashtags and the name of the file it carries, by post id
if EXPORT:
    _ids = {p['id'] for s in songs for p in s['posts']}
    post_ctx = {str(m['id']): {'tags': [e['text'][1:] for e in m.get('text_entities', []) if e['type'] == 'hashtag'],
                               'file': m.get('file_name') or ''}
                for m in json.load(open(EXPORT, encoding='utf-8'))['messages'] if m.get('id') in _ids}
    json.dump(dict(sorted(post_ctx.items(), key=lambda kv: int(kv[0]))), open(CONTEXT, 'w', encoding='utf-8'),
              ensure_ascii=False, separators=(',', ':'))
else:
    post_ctx = json.load(open(CONTEXT, encoding='utf-8')) if os.path.exists(CONTEXT) else {}
post_tags = {k: v['tags'] for k, v in post_ctx.items()}

# Audio saved from YouTube keeps the video id at the end of its file name ("... jZ0xxHOzmzI.m4a"): that
# is the very video the song was posted from.
FILE_ID = re.compile(r'(?:^|[ _\-\[(])([A-Za-z0-9_-]{11})\]?\.(?:m4a|mp3|webm|opus|ogg|mp4|aac)$')


def file_ids(song):
    out = []
    for p in song['posts']:
        m = FILE_ID.search(post_ctx.get(str(p['id']), {}).get('file', ''))
        if m and m.group(1) not in out:
            out.append(m.group(1))
    return out


# ---------------------------------------------------------------- search
def walk(o):
    if isinstance(o, dict):
        if 'videoRenderer' in o:
            yield o['videoRenderer']
        for v in o.values():
            yield from walk(v)
    elif isinstance(o, list):
        for v in o:
            yield from walk(v)


def text(o):
    if not o:
        return ''
    return o.get('simpleText') or ''.join(r.get('text', '') for r in o.get('runs', []))


def secs(s):
    if not s:
        return None
    n = 0
    for p in s.split(':'):
        n = n * 60 + int(p)
    return n


def views(s):
    d = re.sub(r'[^\d]', '', s or '')
    return int(d) if d else 0


def search(q):
    with lock:
        if q in cache:
            return cache[q]
    if OFFLINE:
        return []
    url = 'https://www.youtube.com/results?' + urllib.parse.urlencode({'search_query': q, 'hl': 'en', 'gl': 'US'})
    req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept-Language': 'en-US,en;q=0.9', 'Cookie': 'CONSENT=YES+1'})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=25) as r:
                html = r.read().decode('utf-8')
            m = re.search(r'var ytInitialData = (\{.*?\});</script>', html)
            if not m:
                raise ValueError('no ytInitialData')
            out = []
            for v in walk(json.loads(m.group(1))):
                out.append({
                    'id': v['videoId'],
                    'title': text(v.get('title')),
                    'channel': text(v.get('ownerText')),
                    'views': views(text(v.get('viewCountText'))),
                    'len': secs(text(v.get('lengthText'))),
                    'verified': bool(v.get('ownerBadges')),
                })
                if len(out) >= 8:
                    break
            if not out and attempt < 3:
                raise ValueError('no results (YouTube sometimes serves another layout); retrying')
            with lock:
                cache[q] = out
            return out
        except Exception as e:  # noqa: BLE001 - network hiccups; retry, then give up on this query
            if attempt == 3:
                print(f'  ! {q}: {e}', file=sys.stderr)
                return []
            time.sleep(2 * (attempt + 1))
    return []


# ---------------------------------------------------------------- scoring
def norm(s):
    s = unicodedata.normalize('NFKD', s or '').lower()
    s = ''.join(c for c in s if not unicodedata.combining(c))
    return re.sub(r'[^\wሀ-፿]+', ' ', s).strip()


STOP = {'the', 'a', 'an', 'of', 'and', 'ft', 'feat', 'by', 'official', 'video', 'music', 'lyrics', 'lyric', 'audio', 'new'}


def toks(s):
    return [t for t in norm(s).split() if t not in STOP and t != '_']


def cover(needle, hay):
    """Share of needle's words found in hay (prefix match, so 'yesus' finds 'yesusn')."""
    n = toks(needle)
    if not n:
        return 0.0
    h = toks(hay)
    hit = sum(1 for t in n if any(x == t or (len(t) > 3 and (x.startswith(t) or t.startswith(x))) for x in h))
    return hit / len(n)


RED = re.compile(r'\b(reaction|reacts?|karaoke|nightcore|slowed|sped ?up|8d|1 ?hour|10 ?hours?|loop|tutorial|lesson|'
                 r'how to (play|sing)|piano cover|guitar cover|drum cover|chords|shorts|bass boosted|remix|mashup|'
                 r'instrumental|backing track|minus one|playback)\b', re.I)


# ---------------------------------------------------------------- post context
# tags that say nothing about which recording it is
PLAIN_TAGS = {'songs', 'song', 'spiritual', 'lyrics', 'albums', 'songdedication', 'communityshowcase', 'music',
              'classical', 'classicalmusic', 'orchestra', 'jazz', 'myedits', 'throwback', 'aimusic', 'tiktoks',
              'scripture', 'christianart', 'repost', 'podcasts', 'spotify', 'playlists', 'youtube', 'youtubemusic',
              'movies', 'gospelsongs', 'community', 'synth', 'musicvideos', 'myrelationship', 'pranks', 'digitalart',
              'wedding', 'rescue', 'emm', 'her', 'goodmorninggod', 'seriessuggestions', 'seriessuggestion', 'memes', 'wallpapers'}
# category tags, as the words a YouTube title would use
WORD_TAGS = {'themesong': 'theme song', 'themesongs': 'theme song', 'soundtracks': 'soundtrack', 'soundtrack': 'soundtrack',
             'covers': 'cover', 'cover': 'cover', 'coversongs': 'cover', 'remix': 'remix', 'remixes': 'remix',
             'instrumental': 'instrumental', 'instrumentals': 'instrumental'}


def flat(s):
    return re.sub(r'[^a-z0-9\u1200-\u137f]', '', unicodedata.normalize('NFKD', s or '').lower())


def words(tag):
    """'ShrekSoundTracks' -> 'Shrek Sound Tracks', 'BlackPanther2' -> 'Black Panther 2'."""
    return re.sub(r'(?<=[a-z])(?=[A-Z][a-z])|(?<=[a-z])(?=[0-9])|(?<=[0-9])(?=[A-Za-z])', ' ', tag)


# every title and artist on the shelf, so a tag naming another song is not used as context
NAMES = {flat(s['title']) for s in songs} | {flat(s['artist']) for s in songs if s['artist']}
ARTISTS = {flat(s['artist']): s['artist'] for s in songs if s['artist']}
SONGS_IN_POST = {}
for _s in songs:
    for _p in _s['posts']:
        SONGS_IN_POST.setdefault(_p['id'], []).append(_s)


def like(tag, name):
    """A tag spelling (or misspelling) of a title or artist: 'CounitingMyBlessings' ~ 'Counting my Blessings'."""
    a, b = flat(tag), flat(name)
    if not a or not b:
        return False
    return a in b or b in a or SequenceMatcher(None, a, b).ratio() >= 0.75


def context(song):
    """(words for the query, words that only count in scoring, an artist from the tags when the song has none)"""
    query_hints, score_hints, artist = [], [], None

    def add(lst, w):
        if w.lower() not in (h.lower() for h in lst):
            lst.append(w)

    for p in song['posts']:
        tags = post_tags.get(str(p['id']), [])
        # a post tagged as theme songs / soundtracks / covers / remixes: its other tags say where the song is from
        categorised = any(flat(t) in WORD_TAGS or flat(t).endswith('soundtracks') for t in tags)
        here = SONGS_IN_POST.get(p['id'], [song])
        for tag in tags:
            t = flat(tag)
            if not t or t in PLAIN_TAGS:
                continue
            if t in WORD_TAGS:
                add(query_hints, WORD_TAGS[t])
                continue
            if t.endswith('soundtracks') or t.endswith('soundtrack'):
                base = re.sub(r'Sound[Tt]racks?$', '', tag)
                add(query_hints, (words(base) + ' soundtrack').strip())
                continue
            if like(tag, song['title']) or (song['artist'] and like(tag, song['artist'])):
                continue  # the song's own name
            if t in ARTISTS and not song['artist']:
                artist = artist or ARTISTS[t]
                continue
            if t in NAMES or any(like(tag, o['title']) or (o['artist'] and like(tag, o['artist'])) for o in here if o is not song):
                continue  # another song (or its artist) from the same post
            add(query_hints if categorised else score_hints, words(tag))
    return query_hints[:3], score_hints[:3], artist


CTX = {s['key']: context(s) for s in songs}


def score(song, r):
    title = song['title']
    query_hints, score_hints, tag_artist = CTX[song['key']]
    artist = song['artist'] or tag_artist or ''
    t_cov = cover(title, r['title'])
    a_cov = cover(artist, r['title'] + ' ' + r['channel']) if artist else None
    s = 3.0 * t_cov + (2.0 * a_cov if a_cov is not None else 0)
    hint = ' '.join(query_hints)
    hay = r['title'] + ' ' + r['channel']
    # where the post places the song (Power Rangers, Shrek): decisive when the artist match is weak or the
    # parsed artist is wrong, a light nudge when the artist's own channel is already a match
    place = ' '.join(h for h in query_hints if h not in WORD_TAGS.values())
    if place:
        s += 1.5 * cover(place, hay) * (1 - 0.7 * (a_cov or 0))
    kinds = ' '.join(h for h in query_hints if h in WORD_TAGS.values())
    if kinds:
        s += 0.4 * cover(kinds, hay)
    if score_hints:
        s += 0.6 * cover(' '.join(score_hints), hay)
    flags = set(m.group(0).lower() for m in RED.finditer(r['title'])) - set(m.group(0).lower() for m in RED.finditer(title + ' ' + hint))
    if 'cover' in song['kinds'] or 'cover' in hint.lower():
        flags -= {'piano cover', 'guitar cover', 'drum cover'}
    s -= 1.5 * len(flags)
    if r['len']:
        if song['dur']:
            d = abs(r['len'] - song['dur'])
            s += 0.8 if d <= 20 else 0.3 if d <= 60 else -0.6 if d > 150 else 0
        if r['len'] > 15 * 60:
            s -= 1.0
        if r['len'] < 60:
            s -= 1.0
    s += min(math.log10(r['views'] + 1), 8) * 0.12
    if r['verified']:
        s += 0.2
    return s, t_cov, a_cov, sorted(flags)


def tier(song, best):
    s, t_cov, a_cov, flags = best['s'], best['t'], best['a'], best['flags']
    if flags:
        return 'review'
    hints = [h for h in CTX[song['key']][0] if h not in WORD_TAGS.values()]
    if hints and (a_cov or 0) < 0.5 and cover(' '.join(hints), best['r']['title'] + ' ' + best['r']['channel']) < 0.5:
        return 'review'  # the post places it in a show, film or franchise the video doesn't mention
    if a_cov is not None:
        return 'auto' if t_cov >= 0.75 and a_cov >= 0.5 else 'review'
    # no artist: only a full title match on a well-watched video
    return 'auto' if t_cov >= 1 and best['r']['views'] >= 200_000 and len(toks(song['title'])) >= 2 else 'review'


# ---------------------------------------------------------------- main
YT_IN_POST = re.compile(r'(youtu\.be/|youtube\.com/(watch|playlist|shorts|embed))')


def has_post_video(song):
    return any(seg[0] == 'a' and len(seg) > 2 and YT_IN_POST.search(seg[2] or '') for p in song['posts'] for seg in p['segments'])


def query(song):
    hints, _, tag_artist = CTX[song['key']]
    return ' '.join(x for x in [song['title'], song['artist'] or tag_artist, *hints] if x)


todo = [s for s in songs if not has_post_video(s)]
print(f'{len(songs)} songs, {len(todo)} without a YouTube link in their posts', file=sys.stderr)

done = [0]


def one(song):
    res = search(query(song))
    with lock:
        done[0] += 1
        if done[0] % 50 == 0:
            print(f'  {done[0]}/{len(todo)}', file=sys.stderr)
            json.dump(cache, open(CACHE, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    cands = []
    for i, r in enumerate(res):
        s, t, a, flags = score(song, r)
        cands.append({'r': r, 's': s - 0.15 * i, 't': t, 'a': a, 'flags': flags, 'rank': i})
    cands.sort(key=lambda c: -c['s'])
    return song, cands


with ThreadPoolExecutor(4) as ex:
    results = list(ex.map(one, todo))
json.dump(cache, open(CACHE, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))


# ---------------------------------------------------------------- can it play on the site?
# One YouTube Data API call per 50 videos (1 quota unit each), only here at build time; the
# site itself never calls the API. Results are cached under "status:<id>".
def api_key():
    if os.environ.get('YOUTUBE_API_KEY'):
        return os.environ['YOUTUBE_API_KEY']
    env = os.path.join(ROOT, '.env')
    if os.path.exists(env):
        for line in open(env, encoding='utf-8'):
            k, _, v = line.strip().partition('=')
            if k.strip() == 'YOUTUBE_API_KEY':
                return v.strip().strip('"\'')
    return None


def check_playable(ids, snippet=False):
    """Is each video public and embeddable? With snippet, also keep its title and channel (status cache entries
    made without it are fetched again)."""
    ids = [i for i in dict.fromkeys(ids) if f'status:{i}' not in cache or (snippet and 'title' not in cache[f'status:{i}'])]
    key = api_key()
    if not ids or OFFLINE:
        return
    if not key:
        print('  (no YOUTUBE_API_KEY: skipping the embeddable check)', file=sys.stderr)
        return
    for n in range(0, len(ids), 50):
        batch = ids[n:n + 50]
        url = 'https://www.googleapis.com/youtube/v3/videos?' + urllib.parse.urlencode(
            {'part': 'status,contentDetails' + (',snippet' if snippet else ''), 'id': ','.join(batch), 'key': key,
             'fields': 'items(id,status(embeddable,privacyStatus),contentDetails(regionRestriction)' + (',snippet(title,channelTitle)' if snippet else '') + ')'})
        with urllib.request.urlopen(url, timeout=25) as r:
            items = {it['id']: it for it in json.load(r).get('items', [])}
        for i in batch:
            it = items.get(i)
            ok = bool(it and it['status'].get('embeddable') and it['status'].get('privacyStatus') in ('public', 'unlisted'))
            blocked = (it or {}).get('contentDetails', {}).get('regionRestriction', {}).get('blocked', [])
            cache[f'status:{i}'] = {'ok': ok and len(blocked) < 50, 'exists': bool(it)}
            if snippet:
                cache[f'status:{i}'].update(title=(it or {}).get('snippet', {}).get('title', ''), channel=(it or {}).get('snippet', {}).get('channelTitle', ''))
    json.dump(cache, open(CACHE, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(f'  checked {len(ids)} videos with the YouTube API', file=sys.stderr)


check_playable([c['r']['id'] for _, cands in results for c in cands[:3]] + [v for v in overrides.values() if v])
playable = lambda vid: cache.get(f'status:{vid}', {'ok': True})['ok']  # noqa: E731 - unknown counts as playable
check_playable([i for s in todo for i in file_ids(s)], snippet=True)


def from_file(song):
    """The first id in the song's posted file names that is a real, embeddable video (checked with the API)."""
    for i in file_ids(song):
        st = cache.get(f'status:{i}')
        if st and st['ok'] and st.get('title'):
            return {'id': i, 'title': st['title'], 'channel': st['channel']}
    return None


unplayable = 0
for i, (song, cands) in enumerate(results):
    kept = [c for c in cands[:3] if playable(c['r']['id'])] + cands[3:]
    unplayable += len(cands[:3]) - len([c for c in cands[:3] if playable(c['r']['id'])])
    results[i] = (song, kept)
print(f'  {unplayable} candidates dropped: private or not embeddable', file=sys.stderr)

out, rows = {}, []
counts = {'auto': 0, 'review': 0, 'override': 0, 'file': 0, 'none': 0, 'skipped': 0}
for song, cands in results:
    key = song['key']
    if key in overrides:
        vid = overrides[key]
        if vid and not playable(vid):
            print(f'  ! override for {key} ({vid}) cannot be embedded; pick another', file=sys.stderr)
        if vid:
            r = next((c['r'] for c in cands if c['r']['id'] == vid), None) or next(
                (x for v in cache.values() if isinstance(v, list) for x in v if x['id'] == vid), {'id': vid, 'title': '', 'channel': ''})
            out[key] = {'id': vid, 'title': r['title'], 'channel': r['channel']}
            counts['override'] += 1
        else:
            counts['skipped'] += 1
        continue
    f = from_file(song)
    if f:
        out[key] = f
        counts['file'] += 1
        rows.append((key, song['title'], song['artist'] or '', 'file', f['id'], f['title'], f['channel'], '', ''))
        continue
    if not cands:
        counts['none'] += 1
        rows.append((key, song['title'], song['artist'] or '', 'none', '', '', '', '', ''))
        continue
    best = cands[0]
    t = tier(song, best)
    counts[t] += 1
    r = best['r']
    if t == 'auto':
        out[key] = {'id': r['id'], 'title': r['title'], 'channel': r['channel']}
    rows.append((key, song['title'], song['artist'] or '', t, r['id'], r['title'], r['channel'], f"{best['s']:.2f}", ','.join(best['flags'])))

json.dump(dict(sorted(out.items())), open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print(f'wrote {len(out)} videos -> {os.path.relpath(OUT, ROOT)}  {counts}', file=sys.stderr)

if REPORT:
    with open(REPORT, 'w', encoding='utf-8') as f:
        f.write('key\ttitle\tartist\ttier\tid\tyt_title\tyt_channel\tscore\tflags\n')
        for row in rows:
            f.write('\t'.join(str(x).replace('\t', ' ').replace('\n', ' ') for x in row) + '\n')
