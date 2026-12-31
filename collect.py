#!/usr/bin/env python3
"""Gathers the latest headlines from the five main sites, plus the ones you can switch on, into news.json.

Standard library only. Runs on GitHub every 30 minutes, or by hand:
    python3 collect.py            polite: waits between two calls to AsiaOne
    python3 collect.py --quick    no wait, for testing on the Mac
Keeps headline, one short line, photo link, time and address. Never article text.
If a site fails, its earlier headlines stay and the page says how old they are.
"""
import hashlib, html, json, math, os, re, sys, time, urllib.request, urllib.robotparser
import xml.etree.ElementTree as ET
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'news.json')
OLD = [OUT] + [a for a in sys.argv[1:] if a.endswith('.json')]
SGT = timezone(timedelta(hours=8))
NOW = int(time.time())
KEEP_HOURS = 48
MAX_PER_SITE = 70
MAX_EXTRA = 36          # for each site beyond the main five
UA = 'Mozilla/5.0 (compatible; personal-headline-reader/1.0)'
QUICK = '--quick' in sys.argv


def get(url, tries=2):
    for n in range(tries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept': '*/*'})
            with urllib.request.urlopen(req, timeout=30) as r:
                return r.read().decode('utf-8', 'replace')
        except Exception:
            if n == tries - 1:
                raise
            time.sleep(4)


def clean(s, limit=0):
    s = html.unescape(html.unescape(s or ''))
    s = re.sub(r'<[^>]+>', ' ', s)
    s = re.sub(r'\s+', ' ', s).strip()
    if limit and len(s) > limit:
        s = s[:limit].rsplit(' ', 1)[0].rstrip(',;:. ') + '…'
    return s


def https(u):
    u = html.unescape((u or '').strip())
    if u.startswith('//'):
        u = 'https:' + u
    u = re.sub(r'^http://', 'https://', u)
    return u if u.startswith('https://') else ''


def story(site, url, title, t, line='', img='', cat='', by=''):
    url, title = https(url), clean(title)
    if not url or not title or not t:
        return None
    s = {'id': hashlib.sha1(url.encode()).hexdigest()[:10], 's': site, 'u': url,
         'h': title, 't': min(int(t), NOW)}
    for k, v in (('d', clean(line, 170)), ('i', https(img)), ('c', clean(cat)), ('b', clean(by))):
        if v:
            s[k] = v
    return s


# ---------- one reader per site ----------

def asiaone():
    times = {}
    for u in ET.fromstring(get('https://www.asiaone.com/googlenews.xml').encode()):
        got = {e.tag.split('}')[1]: (e.text or '') for e in u.iter()}
        if got.get('publication_date'):
            times[got['loc']] = (datetime.fromisoformat(got['publication_date']).timestamp(), got.get('title'))
    more = {}
    try:
        if not QUICK:
            time.sleep(60)          # the site asks robots to wait 60 seconds between pages
        page = get('https://www.asiaone.com/')
        data = json.loads(re.search(r'__NEXT_DATA__"[^>]*>(.*?)</script>', page, re.S).group(1))
        for a in data['props']['pageProps']['initStoreData']['model']['data']:
            im = (a.get('image') or [{}])[0]
            more['https://www.asiaone.com' + a.get('alias', '')] = {
                'img': im.get('revampmaincard') or im.get('square_image') or '', 'line': im.get('caption') or '',
                'cat': ((a.get('categoryName') or [{}])[0]).get('name', '')}
    except Exception as e:
        print('  AsiaOne photos skipped:', e)
    return [story('ao', url, title, t, **more.get(url, {'cat': url.split('/')[3].title()}))
            for url, (t, title) in times.items()]


def eightdays():
    root = ET.fromstring(get('https://www.8days.sg/api/v1/rss-outbound-feed?_format=xml').strip().encode())
    out = []
    for i in root.iter('item'):
        th = i.find('{http://search.yahoo.com/mrss/}thumbnail')
        out.append(story('8d', i.findtext('link'), i.findtext('title'),
                         parsedate_to_datetime(i.findtext('pubDate')).timestamp(),
                         i.findtext('description'), th.get('url') if th is not None else '', i.findtext('category')))
    return out


def google():
    root = ET.fromstring(get('https://news.google.com/rss?hl=en-SG&gl=SG&ceid=SG:en').encode())
    out = []
    for i in root.iter('item'):
        by = i.findtext('source') or ''
        title = i.findtext('title') or ''
        if by and title.endswith(' - ' + by):
            title = title[:-len(by) - 3]
        out.append(story('gn', i.findtext('link'), title,
                         parsedate_to_datetime(i.findtext('pubDate')).timestamp(), by=by))
    return out


def mothership():
    out, last = [], None
    for path in ('/', '/category/news', '/category/abroad'):
        try:
            page = get('https://mothership.sg' + path)
        except Exception as e:
            last = e
            continue
        for a in re.findall(r'<article.*?</article>', page, re.S):
            link = re.search(r'<h2[^>]*>\s*<a[^>]*href="(https://mothership\.sg/20[^"]+)"[^>]*>(.*?)</a>', a, re.S)
            when = re.search(r'meta-time[^>]*>\s*([A-Z][a-z]+ \d+, \d{4}, \d+:\d+ [AP]M)', a)
            if not link or not when:
                continue
            img = re.search(r'<img[^>]*src="([^"]+)"', a)
            line = re.search(r'class="excerpt[^>]*>(.*?)</p>', a, re.S)
            cat = re.search(r'href="/category/[^"]*">(.*?)</a>', a, re.S)
            t = datetime.strptime(when.group(1), '%B %d, %Y, %I:%M %p').replace(tzinfo=SGT).timestamp()
            out.append(story('ms', link.group(1), link.group(2), t, line.group(1) if line else '',
                             img.group(1) if img else '', cat.group(1) if cat else ''))
    if not out:
        raise last or ValueError('no stories found on the page')
    return out


def msnews():
    out = []
    for p in json.loads(get('https://mustsharenews.com/wp-json/wp/v2/posts?per_page=40&_fields='
                            'date_gmt,link,title,excerpt,jetpack_featured_media_url')):
        t = datetime.fromisoformat(p['date_gmt']).replace(tzinfo=timezone.utc).timestamp()
        out.append(story('mn', p['link'], p['title']['rendered'], t, p['excerpt']['rendered'],
                         p.get('jetpack_featured_media_url') or ''))
    return out


MEDIA = '{http://search.yahoo.com/mrss/}'


def feed(site, *urls, skip=''):
    """Any ordinary news feed (RSS or Atom). Several feeds of one site are put together."""
    out, last, seen = [], None, set()
    for url in urls:
        try:
            text = get(url).strip()
            root = ET.fromstring(re.sub(r'&(?!#?\w{1,8};)', '&amp;', text).encode())
        except Exception as e:
            last = e
            continue
        atom = '{http://www.w3.org/2005/Atom}'
        for i in list(root.iter('item')) + list(root.iter(atom + 'entry')):
            is_atom = i.tag.startswith(atom)
            if is_atom:
                link = next((l.get('href') for l in i.findall(atom + 'link') if l.get('rel', 'alternate') == 'alternate'), '')
                title = i.findtext(atom + 'title')
                stamp = i.findtext(atom + 'published') or i.findtext(atom + 'updated')
                body = i.findtext(atom + 'summary') or i.findtext(atom + 'content') or ''
            else:
                link, title, stamp = i.findtext('link'), i.findtext('title'), i.findtext('pubDate')
                body = i.findtext('description') or ''
            if not link or link in seen or (skip and re.search(skip, link + ' ' + (title or ''))):
                continue
            seen.add(link)
            try:
                t = (datetime.fromisoformat(stamp.replace('Z', '+00:00')) if re.match(r'\d{4}-', stamp) else parsedate_to_datetime(stamp)).timestamp()
            except Exception:
                continue
            pics = [(int(float(m.get('width') or 0)), m.get('url')) for tag in ('content', 'thumbnail') for m in i.iter(MEDIA + tag)
                    if m.get('url') and not re.search(r'\.(mp4|m3u8|mp3)', m.get('url'))]
            img = max(pics, key=lambda p: p[0])[1].replace('/ace/standard/240/', '/ace/standard/800/') if pics else ''
            if not img:
                img = next((e.get('url') for e in i.iter('enclosure') if (e.get('type') or 'image').startswith('image')), '')
            if not img:
                more = body + (i.findtext('{http://purl.org/rss/1.0/modules/content/}encoded') or '')
                m = re.search(r'<img[^>]+src="(https?://[^"]+)"', html.unescape(more))
                img = m.group(1) if m and 'emoji' not in m.group(1) else (i.findtext('image') or '').strip()
            line = re.sub(r'The post .{0,300} (?:appeared )?first (?:appeared )?on .*$|\[&#8230;\]|\[…\]|Continue reading.*$', '', clean(body))
            out.append(story(site, link, title, t, line, img, i.findtext('category') or ''))
    if not out:
        raise last or ValueError('no stories in the feed')
    return out


# Google also lists a site's archive pages. Those are not stories.
JUNK = re.compile(r'\bArchives?\b.*\bPage \d+|^Page \d+\b|\bPage \d+ of \d+', re.I)


def backup(site, domain):
    """If a site turns us away, take its headlines from Google News. No photos."""
    root = ET.fromstring(get('https://news.google.com/rss/search?q=site:%s+when:2d&hl=en-SG&gl=SG&ceid=SG:en' % domain).encode())
    out = []
    for i in root.iter('item'):
        by = i.findtext('source') or ''
        title = re.sub(r'\s+-\s+' + re.escape(by) + r'$', '', i.findtext('title') or '')
        if JUNK.search(title):
            continue
        out.append(story(site, i.findtext('link'), title, parsedate_to_datetime(i.findtext('pubDate')).timestamp()))
    return out


SITES = [('ao', 'AsiaOne', asiaone, 'asiaone.com'), ('8d', '8 Days', eightdays, '8days.sg'),
         ('gn', 'Google News', google, None), ('ms', 'Mothership', mothership, 'mothership.sg'),
         ('mn', 'MS News', msnews, 'mustsharenews.com')]
MAIN = {k for k, *_ in SITES}

# Sites that can be switched on in Settings. The last number is how many days of stories to keep:
# food and travel blogs post a few times a week, so two days would leave them empty.
EXTRA = [
    ('cn', 'CNA', 'channelnewsasia.com', 2, 'https://www.channelnewsasia.com/api/v1/rss-outbound-feed?_format=xml&category=10416', 'https://www.channelnewsasia.com/api/v1/rss-outbound-feed?_format=xml'),
    ('st', 'The Straits Times', 'straitstimes.com', 2, 'https://www.straitstimes.com/news/singapore/rss.xml'),
    ('bt', 'The Business Times', 'businesstimes.com.sg', 2, 'https://www.businesstimes.com.sg/rss/top-stories', 'https://www.businesstimes.com.sg/rss/singapore'),
    ('sp', 'Stomp', 'stomp.sg', 2, 'https://www.stomp.sg/rss.xml'),
    ('in', 'The Independent', 'theindependent.sg', 2, 'https://theindependent.sg/feed/'),
    ('es', 'The Edge Singapore', 'theedgesingapore.com', 3, 'https://www.theedgesingapore.com/rss.xml'),
    ('gf', 'Goody Feed', 'goodyfeed.com', 4, 'https://goodyfeed.com/feed/'),
    ('rm', 'Rice Media', 'ricemedia.co', 14, 'https://www.ricemedia.co/feed/'),
    ('vp', 'Vulcan Post', 'vulcanpost.com', 7, 'https://vulcanpost.com/feed/'),
    ('tl', 'TheSmartLocal', 'thesmartlocal.com', 14, 'https://thesmartlocal.com/feed/'),
    ('eb', 'Eatbook', 'eatbook.sg', 14, 'https://eatbook.sg/feed/'),
    ('sl', 'Seth Lui', 'sethlui.com', 7, 'https://sethlui.com/feed/'),
    ('ml', 'The MileLion', 'milelion.com', 7, 'https://milelion.com/feed/'),
    ('mm', 'Mainly Miles', 'mainlymiles.com', 7, 'https://mainlymiles.com/feed/'),
    ('mk', 'Malay Mail', 'malaymail.com', 2, 'https://www.malaymail.com/feed/rss/malaysia'),
    ('sc', 'South China Morning Post', 'scmp.com', 2, 'https://www.scmp.com/rss/91/feed'),
    ('bb', 'BBC News', 'bbc.co.uk', 2, 'https://feeds.bbci.co.uk/news/world/rss.xml', 'https://feeds.bbci.co.uk/news/world/asia/rss.xml'),
    ('gu', 'The Guardian', 'theguardian.com', 2, 'https://www.theguardian.com/world/rss'),
    ('aj', 'Al Jazeera', 'aljazeera.com', 2, 'https://www.aljazeera.com/xml/rss/all.xml'),
    ('ta', 'Tech in Asia', 'techinasia.com', 4, 'https://www.techinasia.com/feed'),
    ('ve', 'The Verge', 'theverge.com', 4, 'https://www.theverge.com/rss/index.xml'),
    ('so', 'Soompi', 'soompi.com', 2, 'https://www.soompi.com/feed'),
    ('va', 'Variety', 'variety.com', 2, 'https://variety.com/feed/'),
]
DAYS = {k: days for k, _, _, days, *_ in EXTRA}
SITES += [(k, name, (lambda k=k, urls=urls: feed(k, *urls)), domain) for k, name, domain, _, *urls in EXTRA]

# ---------- photos the feeds leave out ----------

# Google hides the real address. These publishers' own lists of recent stories give it back, matched by headline.
LISTS = {'CNA': 'https://www.channelnewsasia.com/api/v1/sitemap-news-feed?_format=xml',
         'The Straits Times': 'https://www.straitstimes.com/googlenews.xml',
         'The Business Times': 'https://www.businesstimes.com.sg/googlenews.xml'}
PHOTO_SECONDS = 45 if QUICK else 300     # what is left over is fetched on the next run


def plain(h):
    return re.sub(r'[^a-z0-9]', '', clean(h).lower())


def real_addresses(stories):
    """Google stories: swap in the publisher's own address, and the photo if that same story is already here."""
    todo = [s for s in stories if s['s'] == 'gn' and 'news.google.com' in s['u']]
    have = {plain(s['h']): s for s in stories if s['s'] != 'gn' and 'news.google.com' not in s['u']}
    for by, url in LISTS.items():
        mine = [s for s in todo if s.get('b') == by and plain(s['h']) not in have]
        if not mine:
            continue
        try:
            for u in ET.fromstring(get(url).strip().encode()):
                got = {e.tag.split('}')[1]: (e.text or '').strip() for e in u.iter()}
                if got.get('title') and https(got.get('loc')):
                    have.setdefault(plain(got['title']), {'u': https(got['loc'])})
        except Exception as e:
            print('  %s list skipped: %s' % (by, e))
    for s in todo:
        same = have.get(plain(s['h']))
        if same:
            s['u'] = same['u']
            if 'i' in same and 'i' not in s:
                s['i'] = same['i']


def may_frame(headers):
    """Does the site let its page open inside another page?"""
    if headers.get('x-frame-options'):
        return False
    rule = re.search(r'frame-ancestors([^;]*)', ' '.join(headers.get_all('content-security-policy') or []))
    return not rule or '*' in rule.group(1).split()


def gives_text(url):
    """Does the site hand out its article text through its own public reading address (WordPress),
    in a way a browser accepts? Some send the permission twice, and browsers then refuse."""
    host, slug = '/'.join(url.split('/')[:3]), url.split('?')[0].rstrip('/').split('/')[-1]
    me = 'https://eadgpt.github.io'
    try:
        req = urllib.request.Request('%s/wp-json/wp/v2/posts?slug=%s&_fields=content' % (host, slug), headers={'User-Agent': UA, 'Origin': me})
        with urllib.request.urlopen(req, timeout=20) as r:
            may, got = r.headers.get_all('access-control-allow-origin') or [], json.loads(r.read())
        return len(may) == 1 and may[0] in ('*', me) and len(clean(got[0]['content']['rendered'])) > 300
    except Exception:
        return False


def share_photo(url):
    """The picture a site gives for sharing a story, from the top of its page, and whether that page may be framed."""
    req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept': 'text/html'})
    with urllib.request.urlopen(req, timeout=20) as r:
        top = r.read(500000).decode('utf-8', 'replace')
        frame = may_frame(r.headers)
    for want in ('og:image', 'twitter:image'):
        for tag in re.findall(r'<meta\b[^>]*>', top):
            if re.search(r'(?:property|name)=["\']%s["\']' % want, tag):
                m = re.search(r'content=(?:"([^"]+)"|\'([^\']+)\')', tag)
                u = https(m.group(1) or m.group(2)) if m else ''
                if u and not re.search(r'logo|default|placeholder|fallback', u.split('?')[0].split('/')[-1], re.I):
                    return frame, re.sub(r'(cassette\.sphdigital\.com\.sg/[^?]+\?t=og).*', r'\1', u)
    return frame, ''


def add_photos(stories, ways):
    """Looks up missing photos, one site at a time per lane, at the pace each site asks for.
    Once a day per site it also notes how a story can be read inside the page: t text, f framed."""
    real_addresses(stories)
    lanes = defaultdict(list)
    for s in sorted(stories, key=lambda s: -s['t']):
        if 'i' not in s and s.get('n', 0) < 2 and 'news.google.com' not in s['u']:
            lanes[s['u'].split('/')[2]].append(s)
    for s in sorted(stories, key=lambda s: -s['t']):      # a story to test each site with
        host = s['u'].split('/')[2]
        if host != 'news.google.com' and NOW - ways.get(host, ['', 0])[1] > 86400 and not lanes[host]:
            lanes[host].append(s)
    end = time.time() + PHOTO_SECONDS

    def lane(host):
        rules = urllib.robotparser.RobotFileParser()
        try:
            rules.parse(get('https://%s/robots.txt' % host).splitlines())
        except Exception:
            return
        wait, first = max(1, float(rules.crawl_delay(UA) or 0)), True
        for s in lanes[host]:
            if not rules.can_fetch(UA, s['u']):
                continue
            if not first:
                if time.time() + wait > end:
                    return
                time.sleep(wait)
            first = False
            frame, img = False, ''
            try:
                frame, img = share_photo(s['u'])
            except Exception:
                pass
            if NOW - ways.get(host, ['', 0])[1] > 86400:
                ways[host] = [('t' if gives_text(s['u']) else '') + ('f' if frame else ''), NOW]
            if 'i' in s:
                continue
            if img:
                s['i'] = img
            else:
                s['n'] = s.get('n', 0) + 1       # after two misses we stop asking
    with ThreadPoolExecutor(12) as pool:
        list(pool.map(lane, lanes))
    # One picture on many stories of a site is its logo, not a photo.
    same = Counter((s['s'], s['i']) for s in stories if 'i' in s)
    for s in stories:
        if s.get('i') and same[s['s'], s['i']] > 3:
            del s['i']
            s['n'] = 2
    print('Photos: %d of %d stories' % (sum('i' in s for s in stories), len(stories)))


# ---------- joining the same story across sites ----------

STOP = set('''a an the and or but of in on at to for from by with as is are was were be been being it its this that these
those he she they his her their him them who whom which what when where why how after before over under into out up down
off not no new says say said will would can could may might has have had do does did than then so if about more most also
all just now amid while during per via you your i we our my man woman men women people year years old day days dec jan
singapore singaporean singaporeans spore sporean s'pore s'porean local 2026 2027 first last one two three get gets got
make makes made take takes back time us video photo photos'''.split())


def words(s):
    text = (s['h'] + ' ' + s['h'] + ' ' + s.get('d', '')).lower().replace('’', "'")
    text = re.sub(r"'s\b", '', text)
    if s['s'] != 'gn':
        text += ' ' + s['u'].rstrip('/').split('/')[-1].replace('-', ' ')
    out = []
    for w in re.findall(r"[a-z0-9$][a-z0-9$,.']*[a-z0-9]|\d", text):
        if w in STOP:
            continue
        for end in ('ing', 'ed', 'es', 's'):
            if w.endswith(end) and len(w) - len(end) > 3:
                w = w[:-len(end)]
                break
        out.append(w)
    return Counter(out)


def join(stories):
    """Marks stories about the same thing on different sites with the same 'g'."""
    bags = [words(s) for s in stories]
    df = Counter(w for b in bags for w in b)
    n = len(stories)
    vec = []
    for b in bags:
        v = {w: (1 + math.log(c)) * math.log(1 + n / df[w]) for w, c in b.items()}
        size = math.sqrt(sum(x * x for x in v.values())) or 1
        vec.append({w: x / size for w, x in v.items()})
    pairs, near = [], {}
    for i in range(n):
        for j in range(i + 1, n):
            if stories[i]['s'] == stories[j]['s'] or abs(stories[i]['t'] - stories[j]['t']) > 36 * 3600:
                continue
            both = vec[i].keys() & vec[j].keys()
            if len(both) < 3:
                continue
            near[i, j] = near[j, i] = score = sum(vec[i][w] * vec[j][w] for w in both)
            if score >= JOIN_AT:
                pairs.append((score, i, j))
    # Strongest links first. A group never holds two stories from one site, and a newcomer
    # must match the whole group on average, so two different crashes don't get mixed up.
    group = {i: {i} for i in range(n)}
    for score, i, j in sorted(pairs, reverse=True):
        a, b = group[i], group[j]
        if a is b or {stories[x]['s'] for x in a} & {stories[x]['s'] for x in b}:
            continue
        links = [near.get((x, y), 0) for x in a for y in b]
        if sum(links) / len(links) < JOIN_AT:
            continue
        a |= b
        for x in b:
            group[x] = a
    for i, s in enumerate(stories):
        s.pop('g', None)
        if len(group[i]) > 1:
            s['g'] = min(stories[x]['id'] for x in group[i])
    return pairs


JOIN_AT = 0.32


def main():
    old = {'stories': [], 'sites': {}}
    for path in OLD:
        try:
            o = json.load(open(path, encoding='utf-8'))
            if o.get('made', 0) > old.get('made', 0):
                old = o
        except Exception:
            pass
    keep = {s['id']: s for s in old['stories'] if not ('news.google.com' in s['u'] and JUNK.search(s['h']))}
    sites = {}
    for key, name, read, domain in SITES:
        was = old['sites'].get(key, {})
        got, note = [], ''
        try:
            got = [s for s in read() if s]
            if not got:
                raise ValueError('empty')
        except Exception as e:
            print('%s failed: %s' % (name, e))
            if domain and key in MAIN:
                try:
                    got = [s for s in backup(key, domain) if s]
                    note = 'backup'
                    # The same headline may already be here with its photo and real address.
                    have = {s['h'].lower() for s in keep.values() if s['s'] == key and 'news.google.com' not in s['u']}
                    got = [s for s in got if s['h'].lower() not in have]
                except Exception as e2:
                    print('  backup failed too:', e2)
                    note = 'failed'
            else:
                note = 'failed'
        for s in got:
            before = keep.get(s['id'])
            s['f'] = before['f'] if before else (NOW if keep and was else s['t'])
            if before:
                s['t'] = before['t']
                if 'news.google.com' not in before['u']:
                    s['u'] = before['u']       # the real address, found earlier
                for k in ('d', 'i', 'c', 'n'): # keep a photo found earlier
                    if k in before and k not in s:
                        s[k] = before[k]
            keep[s['id']] = s
        if not note:                           # real stories are back: drop the backup copies
            keep = {i: s for i, s in keep.items() if not (s['s'] == key and key != 'gn' and 'news.google.com' in s['u'])}
        sites[key] = {'name': name, 'ok': was.get('ok', 0) if note == 'failed' else NOW}
        if note:
            sites[key]['note'] = note
        print('%-12s %3d stories, %3d photos %s' % (name, len(got), sum('i' in s for s in got), note))

    stories, count, said = [], Counter(), set()
    for s in sorted(keep.values(), key=lambda s: (-s['t'], 'i' not in s)):
        same = (s['s'], plain(s['h']))         # Google lists one article under several publishers
        if same not in said and NOW - s['t'] <= DAYS.get(s['s'], KEEP_HOURS / 24) * 86400 and count[s['s']] < (MAX_PER_SITE if s['s'] in MAIN else MAX_EXTRA):
            count[s['s']] += 1
            said.add(same)
            stories.append(s)
    if not stories:
        sys.exit('Nothing collected; news.json left alone.')
    ways = {h: w for h, w in old.get('open', {}).items() if NOW - w[1] < 14 * 86400}
    add_photos(stories, ways)
    pairs = join([s for s in stories if NOW - s['t'] <= KEEP_HOURS * 3600])
    if '--show' in sys.argv:
        for sc, i, j in sorted(pairs):
            print('%.2f  [%s] %s\n      [%s] %s' % (sc, stories[i]['s'], stories[i]['h'], stories[j]['s'], stories[j]['h']))
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump({'made': NOW, 'sites': sites, 'open': ways, 'stories': stories}, f, ensure_ascii=False, separators=(',', ':'))
    print('%d stories, %d joined groups, %d KB' % (len(stories), len({s['g'] for s in stories if 'g' in s}), os.path.getsize(OUT) // 1024))


if __name__ == '__main__':
    main()
