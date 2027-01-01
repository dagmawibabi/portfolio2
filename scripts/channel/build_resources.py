"""Build the /resources link library from the Telegram channel export.

    python -I -X utf8 scripts/channel/build_resources.py <telegram result.json> [--fetch]

Picks the posts tagged #Resources / #Tools (plus a few link-sharing tags such as #Tutorials,
#Fonts, #Sites), turns each into one entry: a title, the owner's description, its links, topics,
date and reactions. Identical URLs are kept once (earliest post); later posts that only
re-share them are folded into the first entry as re-shares.

With --fetch, every link's <title>/og:description/og:site_name is looked up once (2 at a time,
short timeouts, generic User-Agent) and cached in scripts/channel/resources_cache.json; without
it only the cache is used. Writes src/lib/channel/resources.json.
"""
import html
import json
import os
import re
import sys
import urllib.parse
import urllib.request
from collections import Counter
from concurrent.futures import ThreadPoolExecutor

sys.stdout.reconfigure(encoding='utf-8')

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
OUT = os.path.join(ROOT, 'src', 'lib', 'channel', 'resources.json')
CACHE = os.path.join(HERE, 'resources_cache.json')
SELF = {'@dagmawi_babi', '@dagmawj_babi', '@dagmaawi_babi', '@dagmawi_babe', '@dagmawi_babu', '@dagmawui_babi',
        '@dagmaw_babi', '@dagmawi_ba'}
UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36'

args = [a for a in sys.argv[1:] if not a.startswith('--')]
FETCH = '--fetch' in sys.argv
messages = json.load(open(args[0], encoding='utf-8'))['messages']

PRIMARY = {'resources', 'tools'}
# link-sharing tags that are resources in spirit; only posts that actually share a link count
SECONDARY = {'tutorials', 'courses', 'fonts', 'extensions', 'newsletters', 'cheatsheets', 'roadmaps', 'sites',
             'websites', 'sitesuggestion', 'guides'}
# Hand-picked exclusions (judgement calls after reading the posts):
SKIP_IDS = {
    8513,                                   # a photo of a multitool, no link
    31665,                                  # "these were all in my drafts" note
    21630, 42725,                           # links only to the owner's own older posts
    2247, 2651, 15317, 15321, 17816, 22828, 26789, 33316, 33378, 35352,  # ads, referrals, events, self-promo
    21788, 23975, 23946,                    # private files-channel uploads / NotebookLM experiments
    44847,                                  # announces this site's own /resources page
    45481, 45491, 45496, 45502, 45504, 45507, 45514, 45515,  # fine-tuning 101 steps; 45479 opens the series
    15830, 32648, 33383,                    # duplicates of the post before/after them
}
# Links that are mentioned in passing rather than shared (the owner's org, a customer list).
DROP_URLS = {'benaiah.org', 'dub.sh'}

# Titles written by hand where the post's own first line isn't the product's name.
TITLES = {
    45479: 'Fine-tuning 101', 45038: 'GotQuestions topic map',
    44679: 'Spelunkr TV', 44607: 'Tech TikTok pages', 44238: 'Bible cross-references', 43998: 'Pele',
    42656: '56k.rip', 42598: 'Handwriting to font', 42432: 'Cloudflare quick tunnels', 40721: 'R2 vs S3 vs Vercel Blob',
    40718: 'Cloudflare R2', 40466: 'mni-ml', 40458: 'HiburMono', 40268: 'Boneyard', 39523: 'Better Stack',
    39488: 'Knip', 39136: 'Steps to own your music', 37878: 'Substack video downloader', 37593: 'MongoDB Atlas Triggers',
    37549: 'Network analysis tools', 37250: 'MicroGPT.js', 37086: 'Searching for Birds', 37040: "Karpathy's MicroGPT",
    36792: 'Bible study series on YouTube', 36763: 'Dart & Flutter tutorial', 36109: 'E2B', 35914: 'Navbar Gallery',
    35721: 'Ethiopian payment verification', 35714: 'Resend', 35578: 'Kan.bn', 35469: 'Shopify Editions',
    35200: 'AI benchmarks', 34902: 'Internet speed testers', 33969: 'Cosmos', 33905: 'Oh no Type Co.',
    33833: 'Infisical', 33812: 'Learn Affinity', 33754: 'Lilex', 33679: 'The Pinouts Book',
    33677: 'Tailwind colours', 33672: 'Happy Hues', 33588: 'Affinity for beginners', 33195: 'Clone all your GitHub repos',
    32993: 'Vicinae', 32838: 'YouTube Thumbnail Averager', 32664: 'Tech talk channels',
    32650: 'SvelteKit & Next.js config files, explained', 32474: 'XYFlow', 32465: 'Postspark', 32464: 'PICO-8',
    32226: 'OpenCode & Gemini CLI', 32118: 'The AI SDK stack', 31976: 'Polar', 31970: 'Tokei', 31967: 'Models.dev',
    31961: 'DataBuddy', 31954: 'Featurebase', 31884: 'Moving Icons', 31659: 'Hunter Script', 31634: 'Runed',
    31631: 'FVM', 31624: 'Ray.so & Chalk.ist', 31622: 'Linear & Plane', 31115: 'Animated icons',
    31111: "Dmytro's portfolio", 31061: 'Moving out in Addis Ababa', 30875: 'Learn MCP', 30010: 'Waitlister',
    29877: 'My favourite newsletters', 29823: 'Reclaim space from hiberfil.sys', 29818: 'Letterboxd',
    29707: 'YouTube keyboard shortcuts', 29612: 'Advanced Flutter course', 29118: 'Convex', 28781: 'DeepWiki',
    28763: 'Iconify', 28761: 'OpenAI Academy', 28722: 'Freelancing & online business sessions', 26089: 'Cobalt',
    25975: '21st.dev', 25895: 'Flutter Clean Architecture extension', 25488: 'Make It Yourself',
    25472: 'CodeNight Weekly Digest', 25457: 'Amharic Fonts', 25450: 'CORS, on MDN', 24488: 'shadcn-svelte',
    24468: 'Dokploy', 24449: 'A lovely Svelte tutorial', 24423: 'shadcn/ui', 24377: 'NGINX config generator',
    23817: 'Design the next iPhone', 23816: 'Space Elevator', 23815: 'Internet Artifacts',
    23803: 'Absurd Trolley Problems', 23792: 'Justice with Michael Sandel', 22950: 'FidelPops',
    22631: 'LLM Visualization', 22602: '3D DOM Viewer', 22544: 'GetComics', 21421: 'AASTU software engineering materials',
    21083: 'Bruno', 21010: 'ViewStats', 20980: 'Fadr stems', 20888: 'Centralized vs decentralized vs distributed',
    20763: 'Lambda Labs', 20190: "Ilya Sutskever's reading list", 20128: 'Wongelu Ministries',
    20000: 'Theology college materials', 19946: 'AI News newsletter', 19326: "Steven Tey's launch playbook",
    19120: 'Chromia', 18921: 'Is Bun Windows yet?', 18803: 'roadmap.sh AI roadmaps', 18787: 'Learn TON',
    18420: 'Running an open-source project', 18236: 'Huawei networking course',
    18075: 'Apple identity guidelines notebook, 1987', 18064: 'A programming roadmap',
    17832: "Eleny Kahsay's newsletter", 17673: "Pastor Vlad's newsletter", 17471: 'Kaggle Learn',
    17308: 'Build a CPU from scratch', 17307: 'CPU from scratch: the steps', 17184: 'StickerImage', 17032: 'Lucide',
    16367: 'Laptop & electronics shops', 16188: 'Bible Study Tools app', 16178: 'Bible reading plans & study apps',
    15829: 'My guide to ML/AI', 15828: "Karpathy's intro to LLMs", 15710: 'Bible study resources',
    15276: 'The reality of living abroad', 15255: 'Fabric.vc', 15103: 'Amharic C++ tutorial', 14295: 'Killed by Google',
    13927: 'Lusion', 13443: "Yi-Wen Lin's sketches", 13350: 'The Password Game', 13182: 'Learning Rust',
    12986: 'LogLib', 12251: 'MongoDB cheat sheet', 11777: 'You Are Awful', 11163: 'crontab.guru',
    10215: 'Starship virtual tour', 6279: 'GeezFonts', 5921: 'NASA multimedia', 5588: 'Telegram channels & bots I use',
    2487: 'GetComics & reading orders', 2329: 'The Most Exclusive Website', 418: 'Progress bars, to the next millennium',
    33462: 'Affinity', 32041: 'AI (in dev) Foundations', 30884: 'Making Software', 31650: 'Branding Style Guides',
    44459: 'Advent of System Design', 37461: 'Prime cheatsheet', 37360: 'LLMFit', 34934: 'Typst',
    32673: 'Kibo UI patterns', 33339: 'Keyshift', 33618: 'Expo Launch', 28777: 'Tmux Reference',
    35861: 'GPT from scratch in Go & Rust', 34613: 'Evals 101', 34997: 'Size of Life',
    17619: 'Distributed Systems, the book & notes',
}
# Topic fixes where keyword scoring guessed wrong.
TOPIC_FIX = {
    45479: ['AI', 'Learning'], 45038: ['Faith', 'Learning'],
    44607: ['Learning', 'Dev'], 39136: ['Fun'], 29818: ['Fun'], 21010: ['Product'], 20980: ['Fun'],
    15276: ['Learning'], 15920: ['Faith', 'Ethiopia'], 12986: ['Dev', 'Ethiopia'], 26998: ['Learning', 'Fun'],
    32226: ['AI', 'Dev'], 32118: ['AI', 'Dev'], 22631: ['AI', 'Learning'], 17308: ['Learning', 'Dev'],
    15710: ['Faith'], 22642: ['Learning', 'Dev'], 28760: ['AI', 'Learning'], 5921: ['Fun', 'Learning'],
    20190: ['AI', 'Learning'], 29877: ['Product', 'AI'], 17673: ['Faith'], 16178: ['Faith'], 16188: ['Faith'],
    36799: ['Faith', 'Learning'], 36792: ['Faith', 'Learning'], 36790: ['Faith', 'Learning'],
    36789: ['Faith', 'Learning'], 5588: ['Ethiopia', 'Fun'], 22950: ['Ethiopia', 'Fun'],
    36129: ['Design', 'Ethiopia'], 15134: ['Dev', 'Learning'], 13400: ['Design', 'Dev'],
    31111: ['Design'], 37549: ['Dev', 'Learning'], 31659: ['Dev', 'Learning'], 24449: ['Dev', 'Learning'],
    17832: ['Product', 'Ethiopia'], 21421: ['Learning', 'Ethiopia'], 18236: ['Learning', 'Dev'],
    18064: ['Learning', 'Dev'], 20000: ['Faith', 'Learning'], 28722: ['Product', 'Ethiopia'],
    31061: ['Ethiopia'], 25472: ['Product', 'Ethiopia'], 35721: ['Dev', 'Ethiopia'],
    32838: ['Design', 'Fun'], 21782: ['Learning', 'AI'], 33679: ['Learning', 'Dev'],
    12853: ['Faith', 'Fun'], 2487: ['Fun'], 22544: ['Fun'], 14295: ['Fun'], 40458: ['Design', 'Ethiopia'],
    25457: ['Design', 'Ethiopia'], 42598: ['Design', 'Ethiopia'], 33339: ['Dev', 'Ethiopia'],
    6279: ['Design', 'Ethiopia'], 15103: ['Learning', 'Ethiopia'], 29612: ['Learning', 'Ethiopia'],
    12174: ['Fun'], 22471: ['Fun'],
}
# Thumbnail-blend series (#Tools #Thumbnails): only the post that shares the tool is a resource.
SERIES_TAG = 'thumbnails'
PLACEHOLDER_HOSTS = {'abc.com', 'def.com', 'example.com'}


# ---------------------------------------------------------------- helpers (as in build.py)
def tags(m):
    return [p['text'][1:] for p in m.get('text_entities', []) if p['type'] == 'hashtag']


def reactions(m):
    return sum(r.get('count', 0) for r in m.get('reactions', []))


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
        elif t == 'mention_name':
            out.append(['t', s])
        elif t == 'link':
            out.append(['a', s, s if re.match(r'^https?://', s, re.I) else 'https://' + s])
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
    # the signature line ("@Dagmawi_Babi") is dropped above; trim what's left of it
    while merged and merged[-1][0] == 't' and not merged[-1][1].strip():
        merged.pop()
    if merged and merged[-1][0] == 't':
        merged[-1][1] = merged[-1][1].rstrip()
    if merged and merged[0][0] == 't':
        merged[0][1] = merged[0][1].lstrip()
    return merged


def seg_text(segs):
    return ''.join(s[1] for s in segs)


def private(url):
    """Links into private chats, invite links and the owner's private files channel."""
    return bool(re.match(r'^https?://(t\.me|telegram\.me)/(c/|\+|joinchat)', url, re.I))


def host_of(url):
    h = urllib.parse.urlparse(url).netloc.lower()
    h = re.sub(r'^(www|m)\.', '', h)
    return h.split(':')[0]


DROP_PARAMS = re.compile(r'^(utm_\w+|si|igshid|_r|_t|ref|rid|feature)$')


def norm(url):
    """Canonical form for de-duplication: no scheme, www, tracking params or trailing slash."""
    u = urllib.parse.urlparse(url.strip())
    q = [(k, v) for k, v in urllib.parse.parse_qsl(u.query) if not DROP_PARAMS.match(k)]
    path = u.path.rstrip('/')
    host = host_of(url)
    if host == 'youtu.be':
        host, q = 'youtube.com', [('v', path.lstrip('/'))] + q
        path = '/watch'
    return (host + path + ('?' + urllib.parse.urlencode(sorted(q)) if q else '')).lower()


def clean_url(url):
    u = urllib.parse.urlparse(url.strip())
    q = [(k, v) for k, v in urllib.parse.parse_qsl(u.query, keep_blank_values=True) if not DROP_PARAMS.match(k)]
    return urllib.parse.urlunparse((u.scheme.lower() or 'https', u.netloc.lower(), u.path, '', urllib.parse.urlencode(q), u.fragment))


# ---------------------------------------------------------------- titles
BULLET = re.compile(r'^\s*[•·▪]\s*')
DOMAINISH = re.compile(r'^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+(/\S*)?$')


def guess_title(text, links):
    lines = [l.strip() for l in text.split('\n')]
    # "Product Name\n• link" — the line right before the first bullet
    for i, l in enumerate(lines):
        if BULLET.match(l) and i > 0:
            cand = lines[i - 1].strip()
            cand = re.sub(r'\s*[—–-]\s*$', '', cand)
            if cand and len(cand) <= 56 and not BULLET.match(cand) and not cand.endswith(('.', ':', '!', '?', ',')) \
                    and not re.match(r'^(here|this|and|also|or|it|i |if |the |you|they|his|her|check|just|watch|source|it\'s)', cand, re.I):
                return cand
            break
    first = next((l for l in lines if l), '')
    if 2 < len(first) <= 48 and not first.startswith(('@', '•', 'http')) and not first.endswith(('.', ':', '!', '?', ',')):
        return first
    # "Convex.dev is an absolutely amazing…" — the product is the domain the post opens with
    m = re.match(r'^\s*([A-Z][\w-]*(?:\.[a-z]{2,})+)\b', text)
    if m:
        return m.group(1)
    for l in links:
        if DOMAINISH.match(l['l']) and '/' not in l['l'] and l['l'][0].isupper():
            return l['l']
    return None


def strip_title(segs, title):
    """Drop a leading "Title\n• " so the card doesn't say the name twice."""
    if not title or not segs or segs[0][0] not in ('t', 'b'):
        return segs
    first = segs[0][1]
    if not first.startswith(title):
        return segs
    rest = first[len(title):]
    if rest and not rest.startswith('\n'):
        return segs
    out = [list(s) for s in segs]
    out[0][1] = rest.lstrip('\n')
    if out[0][0] == 'b' and not out[0][1]:
        out.pop(0)
        if out and out[0][0] == 't':
            out[0][1] = out[0][1].lstrip('\n')
    if out and out[0][0] == 't' and re.fullmatch(r'\s*[•·]\s*', out[0][1]) and len(out) > 1 and out[1][0] == 'a':
        out = out[2:]
        if out and out[0][0] == 't':
            out[0][1] = out[0][1].lstrip()
    return [s for s in out if s[1]]


# ---------------------------------------------------------------- topics
TOPICS = [
    ('AI', {'ai', 'aiml', 'ml', 'llm', 'llms', 'gpt', 'mcp', 'evals', 'aisdk', 'agents', 'finetuning', 'benchmarks',
            'microgpt', 'andrejkarpathy', 'kaggle', 'lambdalabs', 'deepwiki', 'modelsdev', 'e2b', 'llmfit', 'cursor',
            'prime', 'notebooklm', 'gemini', 'openai', 'howtobuildanagent', 'chatgpt'},
     re.compile(r'\b(AI|LLMs?|GPT|ML|machine learning|neural|agents?|models?|fine-?tun|Karpathy|OpenAI|Gemini|MCP)\b')),
    ('Dev', {'github', 'repos', 'programming', 'coding', 'sveltekit', 'svelte', 'shadcn', 'nginx', 'cors', 'mdn', 'vercel',
             'convex', 'runed', 'xyflow', 'flutter', 'fvm', 'mongodb', 'cronjobs', 'semver', 'opengraph', 'dokploy',
             'bruno', 'postman', 'cloudflare', 'r2', 'tailscale', 'infisical', 'maestro', 'knip', 'resend', 'cli',
             'tmux', 'scripts', 'configfiles', 'expolaunch', 'devtools', 'oss', 'opensource', 'systemdesign', 'rust',
             'go', 'boneyard', 'pele', 'e2b', 'monitoring', 'betterstack', 'databuddy', 'codesnippets', 'haptic',
             'extensions', 'browsers', 'networking', 'windows', 'vicinae', 'distributedsystems', 'cpu', 'dld',
             'electronics', 'pinouts', 'blockchain', 'blockchains', 'ton', 'chromia', 'chatapp', 'triggers', 'aisdk',
             'reverseengineering', 'x86re', 'adent', 'gamedesign'},
     re.compile(r'\b(API|SDK|repo|open[- ]source|deploy|database|framework|Svelte|React|Flutter|NGINX|terminal|devs?|code)\b', re.I)),
    ('Design', {'design', 'uiux', 'icons', 'lucide', 'fonts', 'typography', 'affinity', 'graphicsdesign', 'brandguidelines',
                'cosmos', 'postspark', 'mockups', 'logo', 'blender', 'thumbnails', 'raycast', 'chalkist', 'maps',
                'maptoposter', '21stdev', 'visualization'},
     re.compile(r'\b(design|UI|icons?|fonts?|typeface|typography|colou?rs?|palettes?|inspiration|mockups?|illustrations?)\b', re.I)),
    ('Learning', {'tutorials', 'courses', 'books', 'roadmaps', 'lessons', 'guides', 'cheatsheets', 'makingsoftware', 'ode5',
                  'exitexam', 'spm', 'deepdive', 'papers'},
     re.compile(r'\b(learn|learning|course|tutorials?|lectures?|book|guide|roadmap|from scratch|explains?|beginner|playlist|cheat ?sheet|talks?)\b', re.I)),
    ('Faith', {'spiritual', 'bible', 'biblestudytools', 'vladhungrygen', 'christian'},
     re.compile(r'\b(Bible|God|church|theology|Christian|sermons?|gospel|devotional|pastor|ministr)', re.I)),
    ('Ethiopia', {'ethiopia', 'amharic', 'pc', 'laptops', 'shops', 'geezfonts'},
     re.compile(r'(Ethiopia|Amharic|Addis|AASTU|Telebirr|Chapa|ETB|[ሀ-᎟])')),
    ('Product', {'startup', 'polar', 'featurebase', 'waitlists', 'linear', 'plane', 'kanban', 'newsletters'},
     re.compile(r'\b(startup|product hunt|launch(ing)?|monetiz|customers?|feedback|roadmaps? and changelogs|project management|wait-?list)\b', re.I)),
    ('Fun', {'sites', 'websites', 'sitesuggestion', 'comicbooks', 'thesims', 'games', 'trolleyproblem', 'spaceelevator'},
     None),
]
HOST_TOPIC = [
    (re.compile(r'github\.com|gist\.github|npmjs|\.dev$|docs\.'), 'Dev'),
    (re.compile(r'neal\.fun'), 'Fun'),
    (re.compile(r'huggingface|openai|anthropic|ai-sdk|openrouter|kaggle'), 'AI'),
    (re.compile(r'fonts\.google|dribbble|behance|figma'), 'Design'),
]


def topics_for(tag_set, text, links, primary):
    scores = Counter()
    for name, keys, rx in TOPICS:
        if keys & tag_set:
            scores[name] += 3
        if rx:
            scores[name] += min(2, len(rx.findall(text)))
    for l in links:
        for rx, name in HOST_TOPIC:
            if rx.search(l['h']):
                scores[name] += 1
    # YouTube-heavy entries are almost always something to watch and learn from
    if links and sum(1 for l in links if 'youtube' in l['h'] or 'youtu.be' in l['h']) >= len(links) / 2:
        scores['Learning'] += 1
    if scores['Faith'] >= 3:  # sermons and Bible studies aren't "dev", whatever words they use
        scores['Dev'] = 0
        scores['AI'] = 0
    ranked = [n for n, s in scores.most_common() if s >= 2]
    if not ranked:
        ranked = [n for n, s in scores.most_common(1) if s] or (['Dev'] if primary else ['Fun'])
    return ranked[:3]


# ---------------------------------------------------------------- collect
entries = []
seen = {}  # norm(url) -> entry
for m in messages:
    if m.get('type') != 'message':
        continue
    tl = {t.lower() for t in tags(m)}
    primary = bool(PRIMARY & tl)
    if not primary and not (SECONDARY & tl):
        continue
    if m['id'] in SKIP_IDS:
        continue
    segs = segments(m)
    text = seg_text(segs)
    links, mentions = [], []
    for s in segs:
        if s[0] != 'a' or not s[2] or s[2].startswith('mailto:'):
            continue
        if s[1].startswith('@'):
            mentions.append(s)
            continue
        url = clean_url(s[2])
        if private(url) or host_of(url) in PLACEHOLDER_HOSTS or norm(url) in DROP_URLS:
            continue
        if host_of(url) in ('t.me', 'telegram.me') and re.match(r'^https?://t\.me/dagmawi_babi/', url, re.I):
            continue  # links to the owner's own posts; the entry already links to its post
        if any(norm(url) == norm(x['u']) for x in links):
            continue
        links.append({'u': url, 'h': host_of(url), 'l': s[1].strip()})
    if SERIES_TAG in tl and not any(l['h'] == 'github.com' for l in links):
        continue
    # A post that lists Telegram channels/bots shares them as @handles: those are its links.
    if not links and mentions and primary and re.search(r'channel|bots?|shops|communit', text, re.I):
        for s in mentions:
            url = s[2]
            if not any(x['u'] == url for x in links):
                links.append({'u': url, 'h': 't.me', 'l': s[1]})
    if not links:
        # Only #Resources posts that carry a real write-up are kept without a link.
        if not primary or len(text) < 160:
            continue
    if not primary and not links:
        continue

    # de-dupe: links already in the library belong to their first post
    fresh = [l for l in links if norm(l['u']) not in seen]
    if links and not fresh:
        first = seen[norm(links[0]['u'])]
        first.setdefault('re', []).append(m['id'])
        first['r'] += reactions(m)
        continue
    links = fresh  # partly re-shared: keep only the new links

    guessed = guess_title(text, links)
    title = TITLES.get(m['id']) or guessed
    body = strip_title(segs, guessed)
    e = {
        'id': m['id'],
        'date': m['date'][:10],
        'title': title,
        'body': body,
        'links': links,
        'topics': TOPIC_FIX.get(m['id']) or topics_for(tl, text, links, primary),
        'tags': [t for t in tags(m) if t.lower() not in PRIMARY],
        'r': reactions(m),
        'img': 'photo' in m or m.get('media_type') in ('video_file', 'animation') or None,
    }
    entries.append(e)
    for l in links:
        seen[norm(l['u'])] = e

# ---------------------------------------------------------------- enrich (optional fetch, cached)
cache = json.load(open(CACHE, encoding='utf-8')) if os.path.exists(CACHE) else {}


def meta(doc, *names):
    for n in names:
        for pat in (
            rf'<meta[^>]+(?:property|name)=["\']{re.escape(n)}["\'][^>]*content=["\']([^"\']*)["\']',
            rf'<meta[^>]+content=["\']([^"\']*)["\'][^>]*(?:property|name)=["\']{re.escape(n)}["\']',
        ):
            mm = re.search(pat, doc, re.I)
            if mm and mm.group(1).strip():
                return html.unescape(mm.group(1).strip())
    return None


def fetch(url):
    try:
        req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept-Language': 'en', 'Accept': 'text/html'})
        with urllib.request.urlopen(req, timeout=10) as r:
            if 'html' not in (r.headers.get('Content-Type') or 'text/html'):
                return {}
            doc = r.read(400_000).decode('utf-8', 'replace')
    except Exception as ex:  # noqa: BLE001 - any failure just means "no enrichment"
        return {'error': type(ex).__name__}
    title = meta(doc, 'og:title', 'twitter:title')
    if not title:
        mm = re.search(r'<title[^>]*>(.*?)</title>', doc, re.I | re.S)
        title = html.unescape(re.sub(r'\s+', ' ', mm.group(1)).strip()) if mm else None
    out = {'title': title, 'description': meta(doc, 'og:description', 'description', 'twitter:description'),
           'site': meta(doc, 'og:site_name')}
    return {k: v[:300] for k, v in out.items() if v}


RETRY = '--retry' in sys.argv  # refetch links that timed out or failed to connect last time
todo = [l['u'] for e in entries for l in e['links']
        if (l['u'] not in cache or (RETRY and cache[l['u']].get('error') in ('TimeoutError', 'URLError')))
        and l['h'] not in ('t.me', 'telegram.me')]
todo = list(dict.fromkeys(todo))
if FETCH and todo:
    print('fetching', len(todo))
    with ThreadPoolExecutor(2) as pool:
        for i, (u, res) in enumerate(zip(todo, pool.map(fetch, todo))):
            cache[u] = res
            if i % 20 == 0:
                print(i, u, res.get('title') or res.get('error'))
                json.dump(cache, open(CACHE, 'w', encoding='utf-8'), ensure_ascii=False, indent=0, sort_keys=True)
    json.dump(cache, open(CACHE, 'w', encoding='utf-8'), ensure_ascii=False, indent=0, sort_keys=True)

# Titles that say nothing about the page (bot walls, consent pages, generic platform names).
DULL_TITLE = re.compile(r'^(just a moment|attention required|access denied|403|404|not found|page not found|error|'
                        r'youtube|before you continue|sign in|log in|telegram|tiktok|x|twitter|instagram|'
                        r'google play|vercel|loading)\b', re.I)
enriched = 0
for e in entries:
    for l in e['links']:
        c = cache.get(l['u']) or {}
        t = (c.get('title') or '').strip()
        t = re.sub(r'^GitHub - ([^:]+)(:.*)?$', lambda mm: mm.group(1), t)  # 'GitHub - owner/repo: blurb' -> 'owner/repo'
        if t and not DULL_TITLE.match(t) and t.lower() != l['h']:
            l['t'] = t
        if l is e['links'][0] and c.get('description') and not DULL_TITLE.match(c['description']):
            l['d'] = c['description'][:220]
        if c.get('site') and len(c['site']) < 40:
            l['s'] = c['site']
        if 't' in l or 'd' in l:
            enriched += 1
    if not e['title']:
        # fall back to the first link's site name, then its page title, then the host
        l = e['links'][0] if e['links'] else None
        if l and l.get('s') and l['h'] not in ('youtube.com', 'github.com'):
            e['title'] = l['s']
        elif l and l.get('t') and len(l['t']) <= 70:
            e['title'] = re.split(r'\s+[|·–—-]\s+', l['t'])[0]
        elif l:
            e['title'] = l['l'] if DOMAINISH.match(l['l']) else l['h']
        else:
            first = seg_text(e['body']).split('\n')[0]
            first = re.split(r'(?<=[.!?])\s', first)[0]
            e['title'] = first if len(first) <= 70 else first[:66].rsplit(' ', 1)[0] + '…'

entries.reverse()  # newest first
for e in entries:
    if not e['img']:
        del e['img']
    if not e['tags']:
        del e['tags']

json.dump({'resources': entries}, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
nlinks = sum(len(e['links']) for e in entries)
print('resources', len(entries), 'links', nlinks, 'enriched links', enriched,
      'link-less', sum(1 for e in entries if not e['links']),
      're-shares', sum(len(e.get('re', [])) for e in entries))
print(Counter(t for e in entries for t in e['topics']))
print('bytes', os.path.getsize(OUT))
