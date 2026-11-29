"""Build the /places data from a Telegram channel export.

    python -I -X utf8 scripts/channel/build_places.py <telegram result.json>

Places and how posts map to them are hand-curated in places_names.py. Locations come from, in
order: coordinates shared in the channel, coordinates in the owner's Google Maps links,
OpenStreetMap Nominatim (max 1 request/second), and finally the neighbourhood centre (marked
approximate). Every network answer is cached in places_cache.json, so re-runs are offline.
Writes src/lib/channel/places.json.
"""
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from places_names import ADDIS, AREA_QUERIES, EXCLUDE, PLACES  # noqa: E402

sys.stdout.reconfigure(encoding='utf-8')
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
OUT = os.path.join(ROOT, 'src', 'lib', 'channel', 'places.json')
CACHE = os.path.join(HERE, 'places_cache.json')
SELF = {'@dagmawi_babi', '@dagmawj_babi'}
UA = 'portfolio-places-build/1.0'

messages = json.load(open(sys.argv[1], encoding='utf-8'))['messages']
cache = json.load(open(CACHE, encoding='utf-8')) if os.path.exists(CACHE) else {}


def save_cache():
    json.dump(cache, open(CACHE, 'w', encoding='utf-8'), ensure_ascii=False, indent=1, sort_keys=True)


# ---------------------------------------------------------------- helpers (as in build.py)
def tags(m):
    return [p['text'][1:].lower() for p in m.get('text_entities', []) if p['type'] == 'hashtag']


def reactions(m):
    return sum(r.get('count', 0) for r in m.get('reactions', []))


def media(m):
    if 'photo' in m:
        return 'photo'
    t = m.get('media_type')
    if t in ('video_file', 'animation', 'video_message'):
        return 'video'
    return t or ('file' if m.get('file') else None)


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


MAPS = re.compile(r'^https?://(maps\.app\.goo\.gl|goo\.gl/maps|maps\.google\.com|(www\.)?google\.com/maps)', re.I)
LETTER = re.compile(r'[A-Za-zሀ-᎟]')


# ---------------------------------------------------------------- match posts to places
by_tag, by_id = {}, {}
for key, p in PLACES.items():
    for t in p.get('tags', ()):
        by_tag.setdefault(t, []).append(key)
    for i in p.get('ids', ()):
        by_id.setdefault(i, []).append(key)

posts = {k: [] for k in PLACES}
unmatched = []
for m in messages:
    if m.get('type') != 'message' or m['id'] in EXCLUDE:
        continue
    tl = tags(m)
    keys = set(by_id.get(m['id'], []))
    for t in tl:
        keys.update(by_tag.get(t, []))
    if 'aastu' in tl and 'dailylife' in tl:
        keys.add('aastu')
    keys = {k for k in keys if 'only' not in PLACES[k] or m['id'] in PLACES[k]['only']}
    if not keys:
        if 'places' in tl:
            unmatched.append(m['id'])
        continue
    segs = segments(m)
    text = seg_text(segs).strip()
    if not text:
        continue  # skip empty posts
    explicit = 'places' in tl or m['id'] in by_id
    if not explicit and not LETTER.search(text):
        continue  # emoji-only posts from broad tags (#ACLA hearts) add nothing
    for k in keys:
        posts[k].append({'id': m['id'], 'date': m['date'][:10], 'segments': segs,
                         'reactions': reactions(m), 'media': media(m)})

if unmatched:
    print('unmatched #Places posts:', unmatched)


# ---------------------------------------------------------------- locate
class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None


def http_redirect(url):
    """One hop of a short link: returns the Location header, or None (not cached, retried next run)."""
    opener = urllib.request.build_opener(_NoRedirect)
    for attempt in range(3):
        time.sleep(1.5 + attempt * 2)
        try:
            opener.open(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=10)
            return None  # no redirect at all
        except urllib.error.HTTPError as e:
            loc = e.headers.get('Location')
            if loc:
                return loc
        except Exception as e:  # noqa: BLE001
            print('  redirect retry', url, type(e).__name__)
    return None


OLC = '23456789CFGHJMPQRVWX'


def plus_code(code, ref_lat, ref_lng):
    """Decode a (possibly short) Open Location Code like 'XPRH+XR8' near a reference point."""
    code = code.upper()
    if '+' not in code or any(c not in OLC for c in code.replace('+', '')):
        return None
    pad = 8 - code.index('+')
    if pad:
        lat, lng = ref_lat + 90, ref_lng + 180
        prefix = OLC[int(lat // 20)] + OLC[int(lng // 20)] + OLC[int(lat % 20)] + OLC[int(lng % 20)]
        code = prefix[:pad] + code
    digits = code.replace('+', '')
    lat = lng = 0.0
    place = 20.0
    for i in range(0, min(10, len(digits)), 2):
        lat += OLC.index(digits[i]) * place
        lng += OLC.index(digits[i + 1]) * place
        lat_res = lng_res = place
        place /= 20
    for ch in digits[10:]:
        lat_res /= 5
        lng_res /= 4
        r, c = divmod(OLC.index(ch), 4)
        lat += r * lat_res
        lng += c * lng_res
    lat, lng = lat - 90 + lat_res / 2, lng - 180 + lng_res / 2
    if pad:  # recover the nearest match to the reference
        res = 20 ** (2 - pad // 2)
        if lat - ref_lat > res / 2:
            lat -= res
        elif ref_lat - lat > res / 2:
            lat += res
        if lng - ref_lng > res / 2:
            lng -= res
        elif ref_lng - lng > res / 2:
            lng += res
    return lat, lng


def coords_from_maps(url, ref):
    """Coordinates in a Google Maps link, following the short-link hop once (cached)."""
    key = 'gm:' + url
    if key not in cache:
        target = url
        if re.search(r'maps\.app\.goo\.gl|goo\.gl/maps', url):
            target = http_redirect(url)
            if not target:
                return None
        cache[key] = target
        save_cache()
    target = urllib.parse.unquote_plus(cache[key])
    m = re.search(r'!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)', target) or re.search(r'@(-?\d+\.\d+),(-?\d+\.\d+)', target) \
        or re.search(r'/place/(-?\d+\.\d+),(-?\d+\.\d+)', target) \
        or re.search(r'[?&](?:q|ll)=(-?\d+\.\d+),(-?\d+\.\d+)', target)
    if m:
        return float(m.group(1)), float(m.group(2))
    pc = re.search(r'/place/([23456789CFGHJMPQRVWX]{4,8}\+[23456789CFGHJMPQRVWX]{2,3})\b', target)
    return plus_code(pc.group(1), *ref) if pc else None


last_call = [0.0]


def nominatim(q):
    key = 'nm:' + q
    if key not in cache:
        wait = 1.1 - (time.time() - last_call[0])
        if wait > 0:
            time.sleep(wait)
        url = 'https://nominatim.openstreetmap.org/search?' + urllib.parse.urlencode(
            {'format': 'json', 'limit': 1, 'q': q})
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=30) as r:
                res = json.load(r)
            cache[key] = [float(res[0]['lat']), float(res[0]['lon']), res[0].get('display_name', '')] if res else None
        except Exception as e:  # noqa: BLE001
            print('  nominatim failed', q, e)
            return None
        finally:
            last_call[0] = time.time()
        save_cache()
    return cache[key]


def near_addis(lat, lng):
    return 8.75 < lat < 9.2 and 38.55 < lng < 39.0


places = []
for key, p in PLACES.items():
    ps = sorted(posts[key], key=lambda x: x['date'], reverse=True)
    if not ps:
        print('no posts for', key)
        continue
    city = p.get('city', ADDIS)
    in_addis = city == ADDIS
    links = [s[2] for x in ps for s in x['segments'] if s[0] == 'a' and MAPS.match(s[2] or '')]
    lat = lng = None
    approx, how = False, None
    if p.get('coords'):
        (lat, lng), how = p['coords'], 'channel'
    nogeo = p.get('nogeo')
    if lat is None and not nogeo:
        for u in links:
            c = coords_from_maps(u, (9.02, 38.75))
            if c and (not in_addis or near_addis(*c)):
                (lat, lng), how = c, 'gmaps'
                break
    if lat is None and not nogeo:
        qs = list(p.get('queries') or [f"{p['name']}, {city}"])
        for q in qs:
            r = nominatim(q if 'Ethiopia' in q else q + ', Ethiopia')
            if r and (not in_addis or near_addis(r[0], r[1])):
                lat, lng, how = r[0], r[1], 'osm'
                break
    if lat is None and not nogeo:
        fb = p.get('fallback') or AREA_QUERIES.get(p.get('area') or '')
        if fb:
            r = nominatim(fb if 'Ethiopia' in fb else fb + ', Ethiopia')
            if r and (not in_addis or near_addis(r[0], r[1])):
                lat, lng, approx, how = r[0], r[1], True, 'area'
    print(f"{key:18} {len(ps):3} posts  {how or '-':8} {lat and round(lat, 5)} {lng and round(lng, 5)}", flush=True)
    item = {
        'key': key, 'name': p['name'], 'kind': p['kind'], 'area': p.get('area'), 'city': city.split(',')[0],
        'note': p.get('note'), 'lat': round(lat, 5) if lat is not None else None,
        'lng': round(lng, 5) if lng is not None else None, 'approx': approx,
        'gmaps': links[0] if links else None,
        'posts': [{'id': x['id'], 'date': x['date'], 'segments': x['segments'], 'reactions': x['reactions'],
                   'media': x['media']} for x in ps],
    }
    places.append(item)

json.dump({'places': places}, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
n_posts = len({x['id'] for pl in places for x in pl['posts']})
print('places', len(places), 'pinned', sum(1 for p in places if p['lat'] is not None),
      'approx', sum(1 for p in places if p['approx']), 'posts', n_posts,
      'bytes', os.path.getsize(OUT))
