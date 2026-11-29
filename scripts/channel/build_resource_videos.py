"""Video previews for /resources: one record per YouTube link in src/lib/channel/resources.json.

    python -I -X utf8 scripts/channel/build_resource_videos.py

- watch / youtu.be / shorts links: id from the URL, title + channel from YouTube's oEmbed.
- playlists: title, channel and cover thumbnail from oEmbed.
- channel pages (@handle): the channel's name, avatar and id from its page; the id gives the
  channel's uploads playlist (UC… -> UU…), so it can play in an embed too.
Results are cached in scripts/channel/resource_videos_cache.json; writes
src/lib/channel/resource_videos.json.
"""
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request
import html as H

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SRC = os.path.join(ROOT, 'src', 'lib', 'channel', 'resources.json')
OUT = os.path.join(ROOT, 'src', 'lib', 'channel', 'resource_videos.json')
CACHE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'resource_videos_cache.json')
UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36'

sys.stdout.reconfigure(encoding='utf-8')
cache = json.load(open(CACHE, encoding='utf-8')) if os.path.exists(CACHE) else {}


def get(url, as_json=False):
    req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept-Language': 'en'})
    with urllib.request.urlopen(req, timeout=30) as r:
        body = r.read().decode('utf-8', 'replace')
    return json.loads(body) if as_json else body


def oembed(url):
    return get('https://www.youtube.com/oembed?format=json&url=' + urllib.parse.quote(url, safe=''), True)


def parse(url):
    """('video', id, start) | ('playlist', list_id) | ('channel', handle_path) | None"""
    u = urllib.parse.urlparse(url if '://' in url else 'https://' + url)
    host = u.netloc.lower().replace('www.', '').replace('m.', '')
    q = urllib.parse.parse_qs(u.query)
    if host == 'youtu.be':
        vid = u.path.strip('/').split('/')[0]
        return ('video', vid, q.get('t', [None])[0]) if vid else None
    if host not in ('youtube.com', 'music.youtube.com'):
        return None
    if u.path == '/watch' and q.get('v'):
        return ('video', q['v'][0], q.get('t', [None])[0])
    m = re.match(r'^/(shorts|live|embed)/([\w-]{6,})', u.path)
    if m:
        return ('video', m.group(2), None)
    if u.path == '/playlist' and q.get('list'):
        return ('playlist', q['list'][0])
    m = re.match(r'^/(@[\w.-]+|channel/UC[\w-]+|c/[\w.-]+|user/[\w.-]+)', u.path)
    if m:
        return ('channel', m.group(1))
    return None


def seconds(t):
    if not t:
        return None
    if t.isdigit():
        return int(t)
    m = re.fullmatch(r'(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?', t)
    return sum(int(x or 0) * k for x, k in zip(m.groups(), (3600, 60, 1))) if m else None


def lookup(url):
    p = parse(url)
    if not p:
        return None
    if p[0] == 'video':
        rec = {'type': 'video', 'id': p[1]}
        s = seconds(p[2])
        if s:
            rec['start'] = s
        try:
            o = oembed(f'https://www.youtube.com/watch?v={p[1]}')
            rec.update(title=o.get('title'), author=o.get('author_name'))
        except Exception as e:
            rec['err'] = str(e)[:80]
        return rec
    if p[0] == 'playlist':
        rec = {'type': 'playlist', 'list': p[1]}
        try:
            o = oembed(f'https://www.youtube.com/playlist?list={p[1]}')
            rec.update(title=o.get('title'), author=o.get('author_name'), thumb=o.get('thumbnail_url'))
        except Exception as e:
            rec['err'] = str(e)[:80]
        return rec
    rec = {'type': 'channel', 'path': p[1]}
    try:
        page = get(f'https://www.youtube.com/{p[1]}')
        cid = re.search(r'"(?:channelId|externalId)":"(UC[\w-]{22})"', page)
        og_t = re.search(r'<meta property="og:title" content="([^"]*)"', page)
        og_i = re.search(r'<meta property="og:image" content="([^"]*)"', page)
        if cid:
            rec['list'] = 'UU' + cid.group(1)[2:]
        if og_t:
            rec['title'] = H.unescape(og_t.group(1))
        if og_i:
            rec['avatar'] = H.unescape(og_i.group(1))
    except Exception as e:
        rec['err'] = str(e)[:80]
    return rec


resources = json.load(open(SRC, encoding='utf-8'))['resources']
urls = []
for r in resources:
    for l in r['links']:
        if parse(l['u']) and l['u'] not in urls:
            urls.append(l['u'])

for i, u in enumerate(urls):
    if u in cache and not cache[u].get('err'):
        continue
    cache[u] = lookup(u)
    print(f'{i + 1}/{len(urls)}', cache[u].get('type'), cache[u].get('title') or cache[u].get('err'), flush=True)
    json.dump(cache, open(CACHE, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    time.sleep(0.4)

out = {u: {k: v for k, v in cache[u].items() if k != 'err'} for u in urls if cache.get(u)}
json.dump(out, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
types = {}
for v in out.values():
    types[v['type']] = types.get(v['type'], 0) + 1
print('wrote', len(out), types, 'failed:', sum(1 for u in urls if cache.get(u, {}).get('err')))
