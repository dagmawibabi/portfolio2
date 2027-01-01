"""Build the /music data (the channel jukebox) from a Telegram channel export.

    python -I -X utf8 scripts/channel/build_songs.py <telegram result.json> [--offline]

Songs come from posts tagged #Songs, #Lyrics, #SongDedication, #CoverSongs..., #ThemeSong and
friends, plus audio files that carry performer/title tags. Each post is read for a song identity
(title + artist) from, in order: the audio file's tags, "Title by Artist" / "Title - Artist" lines,
and the post's CamelCase hashtags. Posts that point at a song ("this next song is dedicated...
👇") are attached to the audio that follows them.

Cover art is looked up once per song with the keyless iTunes Search API and cached in
scripts/channel/songs_cache.json (pass --offline to only use the cache).
Writes src/lib/channel/music.json.
"""
import json
import os
import re
import sys
import threading
import time
import unicodedata
import urllib.parse
import urllib.request
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'src', 'lib', 'channel', 'music.json')
CACHE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'songs_cache.json')
SELF = {'@dagmawi_babi', '@dagmawj_babi'}
UA = 'Mozilla/5.0 (compatible; songs-page-builder/1.0)'

tg_path = sys.argv[1]
OFFLINE = '--offline' in sys.argv
messages = [m for m in json.load(open(tg_path, encoding='utf-8'))['messages'] if m.get('type') == 'message']
by_id = {m['id']: m for m in messages}


# ---------------------------------------------------------------- helpers (as in build.py)
def plain(m):
    t = m.get('text', '')
    return t if isinstance(t, str) else ''.join(p if isinstance(p, str) else p.get('text', '') for p in t)


def raw_tags(m):
    return [p['text'][1:] for p in m.get('text_entities', []) if p['type'] == 'hashtag']


def tags(m):
    return [t.lower() for t in raw_tags(m)]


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


def seg_text(segs):
    return ''.join(s[1] for s in segs)


def words(s):
    return len(re.findall(r'[A-Za-z0-9ሀ-᎟]', s or ''))


# ---------------------------------------------------------------- which posts
SONG_TAGS = {
    'songs', 'song', 'music', 'lyrics', 'songdedication', 'coversongschallenges', 'coversongschallenge',
    'themesong', 'themesongs', 'covers', 'coversongs', 'cover', 'albums', 'spotify', 'playlists', 'playlist',
    'myplaylist', 'gospelsongs', 'spiritualsong', 'classicalmusic', 'classicalsong', 'sadsong', 'funnysongs',
    'soundtracks', 'shreksoundtracks', 'aimusic', 'musicvideos', 'youtubemusic',
}
NON_MUSIC = {
    'podcasts', 'podcast', 'mypodcasts', 'mypodcast', 'aiml', 'notebooklm', 'gemini', 'deepdive', 'aipodcast',
    'spokenwords', 'ትረካ', 'narration', 'sermonjams', 'excerpts', 'audiooverviews', 'motivation', 'abrahamasmelash',
    'drityjokes', 'jokes', 'jokerlaugh', 'audiobooks', 'audiobook', 'sermons', 'sermon', 'prayer', 'poems',
    'poetry', 'dagmawibabipodcast', 'telegramsecretsanta2025', 'halak', 'news', 'comedy', 'standup',
}
NOTE_ONLY = {'albumartchallenge', 'spotify', 'coversongschallenges', 'coversongschallenge', 'playlists', 'music'}
ALL_TAGS = Counter(t for m in messages for t in tags(m))
GENERIC = {t for t, n in ALL_TAGS.items() if n >= 35} | SONG_TAGS | NON_MUSIC | {
    'throwback', 'repost', 'her', 'relationships', 'classical', 'orchestra', 'challenges', 'albumartchallenge',
    'worship', 'gospel', 'love', 'goodnight', 'goodmorning', 'night', 'vibes', 'mood', 'nowplaying', 'tiktoks',
    'covers', 'acoustic', 'live', 'remix', 'hillsong', 'emm', 'got', 'forher', 'devotion', 'christmas', 'kids',
    'goodmorninggod', 'musically', 'musicly', 'nani', 'hewan', 'lovetexts', 'seriessuggestion', 'moviesuggestion',
}


# ---------------------------------------------------------------- cleaning song names
JUNK = re.compile(
    r'\s*[\(\[][^\)\]]*(official|lyric|lyrics|audio|video|visuali[sz]er|album version|explicit|single version|'
    r'hd|hq|4k|320|128|mp3|remaster|full song|new!?|music video|clip officiel|ethiopian|gospel song|mezmur|'
    r'starboy album|from .+?)[^\)\]]*[\)\]]',
    re.I)
FEAT = re.compile(r'\s*[\(\[]?\s*\b(?:feat\.?|ft\.?|featuring)\s+[^\)\]]*[\)\]]?', re.I)


def tidy(s):
    if not s:
        return None
    s = unicodedata.normalize('NFC', s)
    s = s.replace('_', ' ')
    s = re.sub(r'\s+', ' ', s).strip()
    return s or None


def clean_title(t):
    t = tidy(t)
    if not t:
        return None
    t = re.sub(r'\.(mp3|m4a|ogg|wav|flac|opus)$', '', t, flags=re.I)
    t = re.sub(r'\s+-?\s*[A-Za-z0-9\-]{11}(?:\s*\d*)?$', lambda x: '' if re.search(r'[A-Z].*\d|\d.*[A-Z]|-', x.group(0).strip(' -')) else x.group(0), t)
    t = re.sub(r'^\s*\d{1,2}\s*[\.\-]?\s+', '', t)  # track numbers
    t = re.sub(r'^(lyrics|lyric video|official video)\s*[-:]\s*', '', t, flags=re.I)
    t = re.sub(r'\s*-\s*in\s+hd$', '', t, flags=re.I)
    for _ in range(3):
        t = JUNK.sub('', t)
    t = FEAT.sub('', t)
    t = re.sub(r'\s*[\(\[]\s*[\)\]]', '', t)
    t = t.strip(' -–—|"“”\',;:')
    t = re.sub(r'\s+', ' ', t)
    # "Hamet | ሀሜት" keeps the latin half
    if ' | ' in t:
        t = t.split(' | ')[0].strip()
    return t or None


def clean_artist(a):
    a = tidy(a)
    if not a or a.lower() in ('<unknown>', 'unknown', 'unknown artist', 'various artists', 'none'):
        return None
    a = re.sub(r'(?:\s*-\s*Topic|VEVO|Official)$', '', a, flags=re.I).strip()
    a = FEAT.sub('', a).strip(' ,&-')
    a = re.sub(r'\s*[\(\[][^\)\]]*$', '', a).strip()  # an unclosed "(Audio" left by a cut-off tag
    a = a.rstrip('…').strip()
    if len(a) > 40 and ',' in a:
        a = a.split(',')[0].strip()
    return a or None


def norm(s):
    s = unicodedata.normalize('NFKD', s or '').lower()
    s = ''.join(c for c in s if not unicodedata.combining(c))
    s = re.sub(r'^the\s+', '', s)
    s = re.sub(r'\band\b|&', '', s)
    return re.sub(r'[^a-z0-9ሀ-᎟]', '', s)


def primary(artist):
    if not artist:
        return ''
    return norm(re.split(r',|&|\bx\b|\band\b|/|\bft\b|\bfeat\b|\bwith\b', artist, flags=re.I)[0])


def camel(tag):
    """'HowToCry' -> 'How To Cry', 'Zema4Christ' -> 'Zema 4 Christ'."""
    if not re.search(r'[a-z][A-Z]', tag) or not re.match(r'^[A-Za-z0-9]+$', tag):
        return tag if re.search(r'[ሀ-᎟]', tag) else tag[:1].upper() + tag[1:]
    s = re.sub(r'(?<=[a-z])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])|(?<=[A-Za-z])(?=\d)|(?<=\d)(?=[A-Za-z])', ' ', tag)
    return s


# ---------------------------------------------------------------- song identity per post
LINK_LINE = re.compile(r'^\s*[•·\-]?\s*(?:https?://)?(?:t\.me|youtu|www\.youtube|youtube|open\.spotify|music\.youtube)', re.I)
BY_LINE = re.compile(r'^(?P<t>[^\n•@#:]{2,60}?)\s+(?:-\s*)?by\s*[:\-]?\s+(?P<a>[^\n•@#.!?]{2,40}?)\s*[\W\d]*$', re.I)
DASH_LINE = re.compile(r'^(?P<t>[^\n•@#:]{2,60}?)\s+[-–—]\s+(?P<a>[^\n•@#.!?]{2,40}?)\s*[\W]*$')
ORIGINAL = re.compile(r'original song\s*:\s*(?P<t>[^\n]+?)\s+by\s+(?P<a>[^\n]+)', re.I)
STOP_START = re.compile(r'^(i |i\'m|im |this |here|so |a |an |and |but |my |the song|song|it |if |we |you |enjoy|good|have |'
                        r'cover|submission|voting|description|watch|listen|found|stuck|love|some|thanks|check|stay|join)',
                        re.I)


STOP_BY = re.compile(r"^(i |i'm|im |this |here|so |and |but |my |it |if |we |you |enjoy|album|original|or |also|cover|new |a |an |"
                     r"lovely|one of|some |these |that |made |submission|voting|description|uploaded)", re.I)
NOT_TITLE = re.compile(r'\b(repo|files?|channel|version|soundtracks?|songs|playlists?|album|tracks?|vocals|instrumental|'
                       r'remix|original|theme|ep|join|access|here|full|part|live|video|link|released|cover)\b|^(by|or|and|via)\b', re.I)


def plausible(s, bare=False):
    if not s or not (1 <= len(s) <= 60) or words(s) < 2 or s.count(' ') > 9:
        return False
    if bare:
        return (not STOP_START.match(s) and not NOT_TITLE.search(s)
                and (s[:1].isupper() or s[:1].isdigit() or bool(re.match(r'[ሀ-᎟]', s))))
    return (not STOP_BY.match(s) and not re.match(r'^(by|or)\b', s, re.I)
            and not re.search(r'\b(album|ep|playlist|songs|mix)\b', s, re.I))


INLINE = re.compile(r'(?:song|track|cover|banger|hymn)s?\s+(?:called|titled|named)?\s*["“]?(?P<t>[A-Z][^\n.,!?"”]{1,40}?)["”]?'
                    r"\s+by\s+(?P<a>[A-Z][\w'.]*(?:\s+[A-Z][\w'.]*){0,3})")


def line_songs(text):
    """Songs named on their own lines: 'Title by Artist', 'Title - Artist', or a bare title above a • link."""
    lines = [l.strip() for l in text.split('\n')]
    found = []
    m = ORIGINAL.search(text) or INLINE.search(text)
    if m:
        found.append((m.group('t').strip(' "“”'), m.group('a').strip(' ."“”')))
    for i, l in enumerate(lines):
        if not l or l.startswith(('#', '@', '•', '"', '“', '«')) or LINK_LINE.match(l):
            continue
        nxt = lines[i + 1] if i + 1 < len(lines) else ''
        bare = re.sub(r'[\U0001F000-\U0001FFFF☀-➿️‍]+', '', l).strip()
        mm = BY_LINE.match(bare)
        if mm and plausible(mm.group('t')) and (LINK_LINE.match(nxt) or len(bare) < 60):
            found.append((mm.group('t').strip(' "“”—–-'), mm.group('a').strip()))
            continue
        mm = DASH_LINE.match(bare)
        if mm and plausible(mm.group('t')) and LINK_LINE.match(nxt):
            found.append((mm.group('t').strip(' "“”'), mm.group('a').strip()))
            continue
        if LINK_LINE.match(nxt) and plausible(bare, True) and len(bare) <= 45 and not bare.endswith((':', '.', '?')):
            found.append((bare.strip(' "“”'), None))
    return found


def tag_candidates(m):
    """Non-generic hashtags, in their original CamelCase, de-duplicated."""
    seen, out = set(), []
    for t in raw_tags(m):
        lt = t.lower()
        if lt in GENERIC or lt in seen or len(lt) < 3 or re.match(r'^\d+$', lt):
            continue
        seen.add(lt)
        out.append(t)
    return out


def audio_identity(m):
    perf, title = clean_artist(m.get('performer')), m.get('title')
    fname = re.sub(r'\.(mp3|m4a|ogg|wav|flac|opus)$', '', m.get('file_name') or '', flags=re.I)
    if title and not perf and re.search(r'\s[-–]\s', title):
        a, t = re.split(r'\s[-–]\s', title, maxsplit=1)
        perf, title = clean_artist(a), t
    if not title and fname and re.search(r'\s[-–]\s', fname):
        a, t = re.split(r'\s[-–]\s', fname, maxsplit=1)
        a = re.sub(r'^\d{1,2}\s*[\.\-]?\s+', '', a)
        perf, title = clean_artist(a), t
    title = clean_title(title)
    if title and perf and norm(title) == norm(perf):
        return None
    return (title, perf) if title else None


def is_music_audio(m, tl):
    if m.get('media_type') != 'audio_file':
        return False
    if set(tl) & NON_MUSIC:
        return False
    if set(tl) & SONG_TAGS:
        return True
    dur = m.get('duration_seconds') or 0
    if not (75 <= dur <= 720):
        return False
    ident = audio_identity(m)
    # untagged files need a real artist: bare names ("True Love.mp3") are often devotionals or drafts
    return bool(ident and ident[1])


# ---------------------------------------------------------------- read posts
songs = {}  # key -> song
known_artists = {}  # norm -> display
link_song = {}  # private file-repo link id -> song key


def key_of(title, artist):
    return norm(title) + '|' + primary(artist)


def add_song(title, artist):
    k = key_of(title, artist)
    if k not in songs:
        songs[k] = {'title': title, 'artist': artist, 'posts': {}, 'kinds': set(), 'dur': None}
    return k


def post_kinds(m, tl, text):
    ks = set()
    if 'lyrics' in tl:
        ks.add('lyrics')
    if 'songdedication' in tl or re.search(r'dedicat', text, re.I):
        ks.add('dedication')
    if {'covers', 'cover', 'coversongs', 'coversongschallenges', 'coversongschallenge'} & set(tl):
        ks.add('cover')
    if {'themesong', 'themesongs'} & set(tl) or re.search(r'theme song', text, re.I):
        ks.add('theme')
    if 'spiritual' in tl or {'gospelsongs', 'spiritualsong', 'hillsongworship', 'hillsongunited'} & set(tl):
        ks.add('spiritual')
    return ks


def post_record(m):
    return {'id': m['id'], 'date': m['date'], 'segments': segments(m), 'reactions': reactions(m), 'media': media(m)}


# Posts announcing the site's own pages mention #Songs but aren't about a song.
SITE_ANNOUNCEMENT = {'myprojects', 'portfolio'}
# Posts whose songs the text patterns can't read: id -> [(title, artist)].
MANUAL_SONGS = {
    44895: [('Fikir Eske Mekabir', 'Sofia Shibabaw')],
    44966: [('Immortal, Invisible, God Only Wise', 'Martijn de Groot'), ('There Is a Redeemer', 'Keith Green')],
}

candidates = []  # (message, tags) for posts in scope
for m in messages:
    tl = tags(m)
    if SITE_ANNOUNCEMENT <= set(tl):
        continue
    tagged = bool(set(tl) & SONG_TAGS) or ('lyrics' in tl)
    if tagged or is_music_audio(m, tl):
        candidates.append((m, tl))

# pass 1: audio files, which name both title and artist reliably
for m, tl in candidates:
    if m.get('media_type') == 'audio_file' and not (set(tl) & NON_MUSIC):
        ident = audio_identity(m)
        if ident and ident[1]:
            known_artists.setdefault(primary(ident[1]), ident[1])

# pass 2: "by" lines teach us more artists
for m, tl in candidates:
    for t, a in line_songs(plain(m)):
        if a:
            known_artists.setdefault(primary(a), clean_artist(a))

pending_tag_pairs = []  # (message, tagA, tagB) to settle with iTunes
assigned = defaultdict(list)  # message id -> [song keys]
pointers = []  # posts that point at the next audio


def resolve_tags(m, exclude=()):
    """Title/artist from hashtags: a tag that is a known artist is the artist, the rest the title."""
    cands = [t for t in tag_candidates(m) if norm(camel(t)) not in exclude]
    if not cands:
        return []
    artist_tags = [t for t in cands if primary(camel(t)) in known_artists]
    others = [t for t in cands if t not in artist_tags]
    if artist_tags and others:
        a = known_artists[primary(camel(artist_tags[0]))]
        return [(camel(t), a) for t in others[:1]]
    if artist_tags and not others:
        return [(None, known_artists[primary(camel(artist_tags[0]))])]
    if len(others) >= 2:
        pending_tag_pairs.append((m['id'], camel(others[0]), camel(others[1])))
        return []
    return [(camel(others[0]), None)]


for m, tl in candidates:
    text = plain(m)
    found = []
    ident = audio_identity(m) if m.get('media_type') == 'audio_file' else None
    if m['id'] in MANUAL_SONGS:
        found = list(MANUAL_SONGS[m['id']])
    elif ident and not (set(tl) & NON_MUSIC):
        found.append(ident)
    if not found:
        ls = line_songs(text)
        if ls:
            # a bare title takes the post's artist (from tags or a sibling line)
            post_artist = next((a for _, a in ls if a), None)
            if not post_artist:
                for t in tag_candidates(m):
                    if primary(camel(t)) in known_artists:
                        post_artist = known_artists[primary(camel(t))]
                        break
            for t, a in ls:
                found.append((clean_title(t), clean_artist(a) or post_artist))
    n_pending = len(pending_tag_pairs)
    # posts tagged only #Music / #Spotify / #Playlists are talk about music, not a song
    music_only = m.get('media_type') != 'audio_file' and (set(tl) & SONG_TAGS) <= NOTE_ONLY and 'lyrics' not in tl
    if not found and not music_only:
        found = [(t, a) for t, a in resolve_tags(m) if t]
    found = [(t, a) for t, a in found if t and words(t) >= 2 and len(t) <= 70]
    for t, a in found:
        k = add_song(t, a)
        assigned[m['id']].append(k)
        if m.get('media_type') == 'audio_file' and m.get('duration_seconds'):
            songs[k]['dur'] = songs[k]['dur'] or m['duration_seconds']
    # remember which private file-repo links name which song
    links = re.findall(r't\.me/c/\d+/(\d+)', text)
    if len(links) == len(found) and found:
        for lid, k in zip(links, assigned[m['id']]):
            link_song.setdefault(lid, k)
    if not found and len(pending_tag_pairs) == n_pending:
        pointers.append((m, tl))


# ---------------------------------------------------------------- iTunes
cache = json.load(open(CACHE, encoding='utf-8')) if os.path.exists(CACHE) else {}
lock = threading.Lock()


def itunes(term):
    if term in cache:
        return cache[term]
    if OFFLINE:
        return None
    url = 'https://itunes.apple.com/search?' + urllib.parse.urlencode(
        {'term': term, 'entity': 'song', 'limit': 5, 'media': 'music'})
    for attempt in range(4):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept': 'application/json'})
            with urllib.request.urlopen(req, timeout=20) as r:
                res = json.load(r).get('results', [])
            out = [{'t': x.get('trackName'), 'a': x.get('artistName'), 'art': x.get('artworkUrl100'),
                    'y': (x.get('releaseDate') or '')[:4], 'c': x.get('collectionName')} for x in res]
            with lock:
                cache[term] = out
            time.sleep(1.2)
            return out
        except urllib.error.HTTPError as e:
            if e.code in (403, 429, 503):
                time.sleep(30 * (attempt + 1))
                continue
            with lock:
                cache[term] = []
            return []
        except Exception:
            time.sleep(5)
    return None


def tokens(s):
    return set(re.findall(r'[a-z0-9ሀ-᎟]{2,}', unicodedata.normalize('NFKD', (s or '').lower())))


def similar(a, b):
    na, nb = norm(a), norm(b)
    if not na or not nb:
        return False
    if na == nb or (len(na) >= 4 and na in nb) or (len(nb) >= 4 and nb in na):
        return True
    ta, tb = tokens(a), tokens(b)
    return bool(ta and tb) and len(ta & tb) / min(len(ta), len(tb)) >= 0.6


def match(results, title, artist):
    for x in results or []:
        if artist:
            if similar(x['t'], title) and similar(x['a'], artist):
                return x, False
            if similar(x['t'], artist) and similar(x['a'], title):
                return x, True
        elif similar(x['t'], title) and norm(x['t']) == norm(title):
            return x, False
    return None, False


def search_term(title, artist):
    return f'{title} {artist}' if artist else title


# settle hashtag pairs: which of the two tags is the artist?
def settle(pair):
    mid, a, b = pair
    res = itunes(f'{a} {b}')
    x, _ = match(res, a, b)
    if x:
        return mid, (a, b)
    x, _ = match(res, b, a)
    if x:
        return mid, (b, a)
    return mid, (a, b)  # tags usually read "#Title #Artist"


with ThreadPoolExecutor(2) as ex:
    for mid, (t, a) in ex.map(settle, pending_tag_pairs):
        k = add_song(t, a)
        assigned[mid].append(k)
        known_artists.setdefault(primary(a), a)


# ---------------------------------------------------------------- attach the posts that point at a song
def first_audio_after(m, within=4, minutes=30):
    t0 = int(m['date_unixtime'])
    for j in range(1, within + 1):
        nm = by_id.get(m['id'] + j)
        if not nm:
            continue
        if int(nm['date_unixtime']) - t0 > minutes * 60:
            break
        if assigned.get(nm['id']) and nm.get('media_type') in ('audio_file', 'voice_message', 'video_file'):
            return nm
    return None


def audio_before(m, within=3, minutes=20):
    t0 = int(m['date_unixtime'])
    for j in range(1, within + 1):
        nm = by_id.get(m['id'] - j)
        if not nm:
            continue
        if t0 - int(nm['date_unixtime']) > minutes * 60:
            break
        if assigned.get(nm['id']) and nm.get('media_type') in ('audio_file', 'voice_message'):
            return nm
    return None


notes = []
for m, tl in pointers:
    text = plain(m)
    hit = None
    links = re.findall(r't\.me/c/\d+/(\d+)', text)
    for lid in links:
        if lid in link_song:
            hit = [link_song[lid]]
            break
    if not hit and (re.search(r'👇|next song|this song|here\'s it|here is it|theme song', text, re.I) or 'songdedication' in tl):
        nm = first_audio_after(m)
        if nm:
            hit = assigned[nm['id']]
    if not hit and ('songdedication' in tl or words(text) < 80):
        # dedications often close with a reply after the track ("He said he misses you!")
        nm = audio_before(m)
        if nm:
            hit = assigned[nm['id']]
    if hit:
        assigned[m['id']].extend(hit)
    elif words(seg_text(segments(m))) >= 40:
        notes.append(m)


# ---------------------------------------------------------------- merge title-only songs into a named twin
by_title = defaultdict(list)
for k, s in songs.items():
    by_title[norm(s['title'])].append(k)
remap = {}
for k, s in songs.items():
    if not s['artist']:
        twins = [x for x in by_title[norm(s['title'])] if songs[x]['artist']]
        if len(twins) == 1:
            remap[k] = twins[0]
for mid in assigned:
    assigned[mid] = list(dict.fromkeys(remap.get(k, k) for k in assigned[mid]))

for mid, keys in assigned.items():
    m = by_id[mid]
    rec = post_record(m)
    ks = post_kinds(m, tags(m), plain(m))
    for k in keys:
        songs[k]['posts'][mid] = rec
        songs[k]['kinds'] |= ks
for k in remap:
    songs.pop(k, None)


# a song needs at least one post that says something or is the track itself
def worthwhile(s):
    return any(words(seg_text(p['segments'])) >= 3 or p['media'] in ('audio_file', 'voice_message', 'video_file')
               for p in s['posts'].values())


songs = {k: s for k, s in songs.items() if s['posts'] and worthwhile(s)}


# ---------------------------------------------------------------- artwork
def look(item):
    k, s = item
    res = itunes(search_term(s['title'], s['artist']))
    x, swapped = match(res, s['title'], s['artist'])
    if not x and s['artist'] and res is not None:
        # a second try with only the title, for artist names spelled differently
        x, swapped = match(itunes(s['title']), s['title'], s['artist'])
    return k, x, swapped


done = 0
with ThreadPoolExecutor(2) as ex:
    for k, x, swapped in ex.map(look, list(songs.items())):
        s = songs[k]
        done += 1
        if done % 50 == 0:
            print('looked up', done, '/', len(songs), flush=True)
            json.dump(cache, open(CACHE, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
        if x:
            if swapped:
                s['title'], s['artist'] = s['artist'], s['title']
            s['art'] = (x['art'] or '').replace('100x100bb', '600x600bb') or None
            s['album'] = x.get('c')
            s['year'] = int(x['y']) if (x.get('y') or '').isdigit() else None
            if not s['artist']:
                s['artist'] = x['a']
json.dump(cache, open(CACHE, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))


# ---------------------------------------------------------------- write
out = []
for k, s in songs.items():
    posts = sorted(s['posts'].values(), key=lambda p: p['date'])
    out.append({
        'key': re.sub(r'[^a-z0-9ሀ-᎟]+', '-', (norm(s['title']) + '-' + primary(s['artist']))).strip('-')[:60] or str(posts[0]['id']),
        'title': s['title'],
        'artist': s['artist'],
        'art': s.get('art'),
        'album': s.get('album'),
        'year': s.get('year'),
        'dur': s['dur'],
        'kinds': sorted(s['kinds']),
        'posts': posts,
    })
# unique keys
seen = Counter()
for s in out:
    seen[s['key']] += 1
    if seen[s['key']] > 1:
        s['key'] += f'-{seen[s["key"]]}'
out.sort(key=lambda s: s['posts'][-1]['date'], reverse=True)

notes_out = [post_record(m) | {'kinds': sorted(post_kinds(m, tags(m), plain(m)))} for m in reversed(notes)]
json.dump({'songs': out, 'notes': notes_out}, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False,
          separators=(',', ':'))
print('songs', len(out), 'with art', sum(1 for s in out if s['art']), 'with artist', sum(1 for s in out if s['artist']),
      'posts', sum(len(s['posts']) for s in out), 'notes', len(notes_out),
      'kb', os.path.getsize(OUT) // 1024)
