"""Check Neo's three public manuals. Requires lxml and a clean Hugo build."""
import argparse
from collections import Counter
import json
from pathlib import Path
import re
from urllib.parse import unquote, urljoin, urlsplit
import xml.etree.ElementTree as ET

from lxml import html

LANGS = {'en': '/', 'kr': '/kr/', 'ja': '/ja/'}
RELEASE_ANCHOR = re.compile(r'^.*-hahahugoshortcode\d+s(\d+)hbhb$')


def article(doc):
    return doc.xpath('//main/article[@class="prose"] | //main/div[@class="content"]')[0]


def heading_ids(body):
    return body.xpath('.//*[self::h2 or self::h3 or self::h4 or self::h5 or self::h6]/span[@id]/@id')


def normalize_id(name):
    m = RELEASE_ANCHOR.match(name)
    if not m:
        return name
    return 'latest-version' if m[1] == '0' else 'changes'


def code_samples(body):
    # In line-numbered samples the first cell contains only line numbers.
    samples = []
    for code in body.xpath('.//pre/code[not(ancestor::td[@class="lntd"][following-sibling::td])]'):
        text = code.text_content()
        wrapped = re.fullmatch(r'\x60{3}http\n(.*?)\n\x60{3}\s*', text, re.S)
        samples.append(wrapped[1] if wrapped else text)
    return samples


def menu(doc, prefix, url):
    expected = [prefix + path + '/' for path in ('neo', 'dbms', 'dbms-8.5', 'neo/showcases')]
    for cls in ('products', 'mobile-products'):
        links = doc.xpath(f'//*[@class="{cls}"]/a/@href')
        if (links[1:-1] != expected or len(links) != 6 or urlsplit(links[0]).hostname != 'machbase.com'
                or links[-1] != 'https://github.com/machbase/neo-server'):
            return False
        current = expected[-1] if url.startswith(expected[-1]) else expected[0]
        if doc.xpath(f'//*[@class="{cls}"]/a[@aria-current="true"]/@href') != [current]:
            return False
    return True


def check_sql_links(root, lang, problems):
    """The former Neo SQL pages are aliases. Every destination must be a real page."""
    folder = Path(__file__).resolve().parents[2] / 'data/neo' / lang
    routes = json.loads((folder / 'sql_redirects.json').read_text())
    prefix = LANGS[lang]
    targets = {}
    for old, entries in routes.items():
        old_file = root / prefix.strip('/') / old.lstrip('/') / 'index.html'
        default = urlsplit(entries['']).path
        if not old_file.is_file():
            problems.append((old, 'missing SQL redirect', lang))
            continue
        alias = html.fromstring(old_file.read_text())
        link = alias.xpath('//link[@rel="canonical"]/@href')
        if alias.xpath('//main') or len(link) != 1 or urlsplit(link[0]).path != default:
            problems.append((old, 'SQL redirect target', default))
        for destination in set(entries.values()):
            ref = urlsplit(destination)
            if not ref.path.startswith((prefix + 'dbms/', prefix + 'neo/')):
                problems.append((old, 'wrong target language', destination))
                continue
            if ref.path not in targets:
                page = root / ref.path.lstrip('/') / 'index.html'
                targets[ref.path] = html.fromstring(page.read_text()).xpath('//main') if page.exists() else []
            main = targets[ref.path]
            if not main or (ref.fragment and not main[0].xpath('.//*[@id=$id]', id=unquote(ref.fragment))):
                problems.append((old, 'missing target or section', destination))
    return {prefix + old.lstrip('/') for old in routes}


FIELD_PAGES = frozenset(Path(__file__).with_name('field-pages.txt').read_text().splitlines())


DATASETS = frozenset('cookbook/' + s['id'] for s in json.loads(
    (Path(__file__).resolve().parents[2] / 'data/sectors.json').read_text()))


def check(root, baseline=None):
    problems, docs, anchors, links = [], {}, {}, set()
    counts = Counter()
    for lang, prefix in LANGS.items():
        base = root / prefix.strip('/') / 'neo'
        url_base = prefix + 'neo/'
        upgrade = baseline and not (baseline / url_base.strip('/') / 'introduction/index.html').is_file()
        expanded = baseline and not any(
            (baseline / url_base.strip('/') / slug / 'index.html').is_file() for slug in DATASETS)
        old_sql = check_sql_links(root, lang, problems)
        editor = url_base + 'getting-started/sql-editor/'
        sql = prefix + 'dbms/sql/'
        paths = set()
        for path in sorted(base.rglob('index.html')):
            url = '/' + path.parent.relative_to(root).as_posix() + '/'
            doc = html.fromstring(path.read_text(encoding='utf-8'))
            if not doc.xpath('//main'):
                continue
            paths.add(url)
            part = url.removeprefix(url_base)
            body = article(doc)
            ids = doc.xpath('//*[@id]/@id')
            docs[url] = set(ids)
            if len(ids) != len(docs[url]):
                problems.append((url, 'duplicate IDs', [k for k, n in Counter(ids).items() if n > 1][:4]))
            if not menu(doc, prefix, url) or len(doc.xpath('//main//h1')) != 1:
                problems.append((url, 'navigation or page title'))
            head = doc.xpath('//link[@rel="canonical"]/@href')
            if len(head) != 1 or urlsplit(head[0]).path != url:
                problems.append((url, 'canonical URL'))
            chapters = doc.xpath('//*[@id="neo-tree"]/ul[@class="neo-chapters"]/li')
            numbers = doc.xpath('//*[@id="neo-tree"]//span[@class="chapter-number"]/text()')
            if len(chapters) != 13 or numbers != [f'{i:02d}' for i in range(1, 14)]:
                problems.append((url, 'navigation groups'))
            for parent in ('//*[@id="neo-tree"]', '//div[@class="shortcuts"]') if url == url_base else ('//*[@id="neo-tree"]',):
                if doc.xpath(parent + '//a[@class="sql-reference"]/@href') != [sql]:
                    problems.append((url, 'SQL reference link'))
            picker = doc.xpath('//details[@class="language-picker"]//a[@data-lang]')
            if {n.get('data-lang'): n.get('href') for n in picker} != {
                    k: v + 'neo/' + part for k, v in LANGS.items()}:
                problems.append((url, 'language links'))
            anchors[url] = (heading_ids(body), {
                n.get('href'): json.loads(n.get('data-anchors', '{}')) for n in picker
            })
            if doc.xpath('//meta[@name="robots" and contains(@content, "noindex")]'):
                problems.append((url, 'unexpected exclusion'))
            for node in doc.xpath('//a[@href] | //img[@src] | //script[@src] | //link[@href]'):
                dest = node.get('href') or node.get('src')
                if not dest:
                    continue
                address = urlsplit(urljoin(url, dest))
                if address.scheme not in ('', 'http', 'https') or address.hostname not in (None, 'docs.machbase.com', 'localhost'):
                    continue
                target = unquote(address.path)
                file = root / target.lstrip('/')
                if file.is_dir():
                    target = target.rstrip('/') + '/'
                    file = file / 'index.html'
                if target in old_sql:
                    problems.append((url, 'link still uses old SQL path', target))
                if not file.is_file():
                    problems.append((url, 'file', dest))
                if node.tag == 'a' and not node.get('hreflang') and '/neo/' in target and not target.startswith(url_base):
                    problems.append((url, 'wrong language', target))
                if address.fragment:
                    links.add((url, target, unquote(address.fragment)))
            markdown = doc.xpath('//link[@type="text/markdown"]/@href')
            if len(markdown) != 1 or not (root / urlsplit(markdown[0]).path.lstrip('/')).is_file():
                problems.append((url, 'Markdown link'))
            tabs = body.xpath('.//*[@role="tab"]')
            for tab in tabs:
                panel = doc.get_element_by_id(tab.get('aria-controls'), None)
                if panel is None or panel.get('aria-labelledby') != tab.get('id'):
                    problems.append((url, 'tab control'))
            counts['tab groups'] += len(body.xpath('.//*[@role="tablist"]'))
            counts['examples'] += len(code_samples(body))
            counts['tabs'] += len(tabs)
            counts['math'] += len(body.xpath('.//math'))
            counts['diagrams'] += len(body.xpath('.//pre[contains(@class,"mermaid")]'))
            counts['article images'] += len(body.xpath('.//img'))
            if baseline:
                old = baseline / path.relative_to(root)
                if not old.exists():
                    if expanded and part.rstrip('/') in DATASETS:
                        continue
                    if upgrade and part.rstrip('/') in FIELD_PAGES:
                        continue
                    if url == editor and (baseline / url_base.strip('/') / 'sql/index.md').exists():
                        continue
                    problems.append((url, 'new page'))
                    continue
                prev = article(html.fromstring(old.read_text(encoding='utf-8')))
                if set(map(normalize_id, prev.xpath('.//*[@id]/@id'))) - docs[url]:
                    problems.append((url, 'missing legacy anchor'))
                samples = code_samples(body)
                if upgrade and part == 'operations/':
                    # The new diagnostic SELECT precedes the original chapter.
                    samples = samples[1:]
                if code_samples(prev) != samples:
                    problems.append((url, 'code sample changed'))
                for selector in ['.//*[@role="tab"]', './/span[@class="badge-since"]']:
                    labels = [n.text_content() for n in prev.xpath(selector)]
                    if upgrade and part == 'operations/command-line/':
                        labels = [s.replace('v8.9.0', 'v9.0.0') for s in labels]
                    if [n.text_content() for n in body.xpath(selector)] != labels:
                        problems.append((url, 'tabs or version labels changed'))
        counts['pages'] += len(paths)
        required = {url_base + route + '/' for route in FIELD_PAGES | DATASETS}
        if len(paths) != 244 or editor not in paths or paths & old_sql or required - paths:
            problems.append((lang, 'page count', len(paths)))
        home = html.fromstring((base / 'index.html').read_text())
        in_tree = home.xpath('//*[@id="neo-tree"]//a[starts-with(@href, $prefix)]/@href', prefix=url_base)
        hidden = {p for p in paths if p.startswith(url_base + 'tql/chart/') and p != url_base + 'tql/chart/'}
        if len(set(in_tree)) != len(in_tree) or (paths - set(in_tree)) - hidden or set(in_tree) - paths:
            problems.append((lang, 'missing or duplicate entries in navigation', sorted(paths - set(in_tree) - hidden)))
        # Each case must have a localized page, a local illustration and a Markdown link.
        gallery = base / 'showcases'
        cards = html.fromstring((gallery / 'index.html').read_text()).xpath('//a[@class="showcase-card"]')
        targets = {path for path in paths if path.startswith(url_base + 'showcases/') and path != url_base + 'showcases/'}
        if len(cards) != len(targets) or {card.get('href') for card in cards} != targets:
            problems.append((lang, 'missing or duplicated showcase'))
        article_md = (gallery / 'index.md').read_text()
        for card in cards:
            target = card.get('href')
            if f']({target})' not in article_md:
                problems.append((target, 'missing from showcase Markdown'))
            fields = card.get('data-sectors', '').split()
            expected = [url_base + 'cookbook/' + (field + '/' if field != 'general' else '') for field in fields]
            related = html.fromstring((root / target.lstrip('/') / 'index.html').read_text())
            article_text = (root / (target.strip('/') + '.md')).read_text()
            if (not fields or related.xpath('//aside[@class="showcase-related"]//a/@href') != expected
                    or not all(f']({link})' in article_text for link in expected)):
                problems.append((target, 'related cookbook exercises'))
            art = card.xpath('.//use/@href')
            if len(art) != 1 or not art[0].endswith('#' + target.rstrip('/').split('/')[-1]):
                problems.append((target, 'wrong showcase illustration'))
            elif not (root / urlsplit(art[0]).path.lstrip('/')).is_file():
                problems.append((target, 'missing illustration file'))
        counts['showcases'] += len(cards)
        sitemap = ET.parse(root / lang / 'sitemap.xml')
        urls = {urlsplit(e.text).path for e in sitemap.iter() if e.tag.endswith('}loc')}
        if paths != {p for p in urls if p.startswith(url_base)}:
            problems.append((lang, 'sitemap'))
        local = json.loads((base / 'search.json').read_text())
        if set(local) != paths:
            problems.append((lang, 'Neo search coverage'))
        search = json.loads((root / (lang + '.search-data.json')).read_text())
        if old_sql & search.keys() or editor not in search:
            problems.append((lang, 'stale SQL entries in site search'))
        for name, index in [('Neo', local), ('site', search)]:
            release = index[url_base + 'releases/']['data']
            if ('hahahugoshortcode' in json.dumps(release).lower() or
                    not {'latest-version', 'changes'} <= {k.split('#', 1)[0] for k in release}):
                problems.append((lang, name, 'release title or anchor not expanded'))
        # Hextra omits the empty section that lists the remaining chart examples.
        if (paths - search.keys()) != {url_base + 'tql/chart/others/'}:
            problems.append((lang, 'search coverage', sorted(paths - search.keys())[:6]))
        if baseline:
            # Permit only the documented moves and the pages whose editor links changed.
            migrating = (baseline / url_base.strip('/') / 'sql/index.md').exists()
            changed = {
                'neo/getting-started/webui.md', 'neo/tag-analyzer/index.md', 'neo/tutorials/webapp-http.md',
                'dbms/getting-started/index.md', 'dbms/getting-started/quick-start.md',
                'dbms/getting-started/command-cheatsheet.md', 'dbms/connect/neo-bridge.md', 'dbms/sql/index.md'
            } if migrating else set()
            if upgrade:
                changed.update('neo/' + slug + '/index.md' for slug in (
                    'getting-started', 'api-http', 'api-mqtt', 'bridges', 'dashboard', 'import-export',
                    'jsh', 'operations', 'options', 'releases', 'security', 'shell', 'showcases',
                    'tag-analyzer', 'timer', 'tql', 'tutorials', 'whats-new'))
                changed.update(('neo/index.md', 'neo/getting-started/webui.md', 'neo/api-http/write.md',
                                'neo/operations/command-line.md', 'dbms/index.md', 'dbms/getting-started/index.md',
                                'dbms/getting-started/edge-platform.md', 'dbms/operations/index.md',
                                'dbms/reference/manual-map.md', 'dbms/release-notes/index.md', 'dbms/sql/index.md'))
            if expanded:
                changed.update('neo/' + slug + '.md' for slug in (
                    'index', 'introduction', 'getting-started/index', 'getting-started/first-dashboard',
                    'ingestion', 'processing', 'storage', 'analysis', 'visualization', 'applications',
                    'automation', 'reference', 'operations/index', 'cookbook/index', 'showcases/index'))
                changed.update('dbms/' + slug + '.md' for slug in (
                    'index', 'getting-started/index', 'getting-started/edge-platform', 'schema-design/index',
                    'ingestion/index', 'files/index', 'query/index', 'operations/index', 'ai-search/index',
                    'sql/index', 'cookbook/index', 'reference/manual-map', 'release-notes/documentation'))
            for product in ('neo', 'dbms', 'dbms-8.5', 'apps'):
                folder = Path(prefix.lstrip('/')) / product
                def pages(site):
                    return {p.relative_to(site) for p in (site / folder).rglob('*.md')}
                prev, current = pages(baseline), pages(root)
                expected = prev.copy()
                if migrating and product == 'neo':
                    expected -= {folder / ('sql/' + (u.rstrip('/').split('/')[-1] if u != url_base + 'sql/' else 'index') + '.md') for u in old_sql}
                    expected.add(folder / 'getting-started/sql-editor.md')
                if upgrade and product == 'neo':
                    expected |= {folder / (slug + ('/index.md' if slug == 'cookbook' else '.md')) for slug in FIELD_PAGES}
                if upgrade and product == 'dbms':
                    expected.add(folder / 'getting-started/pump.md')
                if expanded and product in ('neo', 'dbms'):
                    expected.update(folder / (slug + '.md') for slug in DATASETS)
                if expected != current:
                    problems.append((lang, product, 'Markdown paths', len(prev ^ current)))
                for f in prev & current:
                    if f.relative_to(prefix.strip('/') or '.').as_posix() in changed:
                        continue
                    previous = (baseline / f).read_text()
                    if upgrade and product == 'neo':
                        # Markdown downloads now resolve package URLs and minimum version labels.
                        previous = re.sub(r'\{\{< neo_since ver="([\d.]+)" /?>\}\}', r'**v\1**', previous)
                        previous = previous.replace('{{< neo_latestver >}}', 'v8.7.4').replace(
                            '{{< neo_releases_url >}}', 'https://github.com/machbase/neo-server/releases')
                    if expanded and product == 'neo' and f.parent == folder / 'showcases' and f.stem != 'index':
                        if not (root / f).read_text().startswith(previous.rstrip() + '\n'):
                            problems.append((str(f), 'showcase content changed before related links'))
                        continue
                    if previous != (root / f).read_text():
                        problems.append((str(f), 'Markdown differs'))
            # tools/dbms/check.py validates updated LLM bodies against the new Markdown files.
            if upgrade or expanded:
                index = json.loads((root / prefix.lstrip('/') / 'llms-chunks.json').read_text())
                if not any(item['url'].endswith('/dbms/getting-started/pump/') for item in index['documents']):
                    problems.append((lang, 'DBMS pump exercise missing from LLM index'))
                if expanded:
                    entries = {urlsplit(item['url']).path for item in index['documents']}
                    if not {prefix + 'dbms/' + slug + '/' for slug in DATASETS} <= entries:
                        problems.append((lang, 'DBMS datasets missing from LLM index'))
            for name in (() if upgrade or expanded else ('llms.txt',) if migrating else ('llms.txt', 'llms-full.txt', 'llms-chunks.json')):
                f = Path(prefix.lstrip('/')) / name
                if (baseline / f).read_bytes() != (root / f).read_bytes():
                    problems.append((str(f), 'DBMS LLM output changed'))
    for origin, dest, fragment in sorted(links):
        if dest in docs and fragment not in docs[dest]:
            problems.append((origin, 'missing fragment', dest, fragment))
    for url, (ids, options) in anchors.items():
        for dest, mapping in options.items():
            if dest == url:
                continue
            if dest not in anchors or [mapping.get(k, k) for k in ids] != anchors[dest][0]:
                problems.append((url, 'translated heading', dest))
            counts['section switches'] += len(ids)
    print(dict(counts))
    if problems:
        for problem in problems[:25]:
            print(*problem)
        raise SystemExit(f'{len(problems)} problems')
    print('Neo links, metadata, tabs and language switches OK')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path)
    parser.add_argument('--baseline', type=Path, help='previous clean output to compare')
    args = parser.parse_args()
    check(args.output, args.baseline)
