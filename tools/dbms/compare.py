"""Compare two clean Hugo builds and audit bookmarks during a manual migration."""
import argparse
from collections import Counter
from html import unescape
from html.parser import HTMLParser
import json
from pathlib import Path
import re
from urllib.parse import urlsplit
import xml.etree.ElementTree as ET

from check import LANGS, SITES, CASES


def warnings(file):
    # Source paths and message order depend on the checkout.
    return Counter(re.sub(r', source ".+"$', '', line) for line in file.read_text().splitlines()
                   if line.startswith('WARN'))


def canonical(page):
    head = page.partition('</head>')[0]
    tag = re.search(r'<link\s+rel="?canonical"?\s+href="?([^"\s>]+)', head)
    return urlsplit(unescape(tag[1])).path if tag else None


class Sections(HTMLParser):
    """Read only the article, excluding the menu and the theme's table of contents."""
    def __init__(self, html):
        super().__init__()
        self.ids = set()
        text = html.partition('<main')[2].partition('>')[2].partition('</main>')[0]
        if '<article' in text:
            text = text.partition('<article')[2].partition('>')[2].partition('</article>')[0]
        if not text:
            raise ValueError('No article body in Hugo output')
        self.feed(text)
        self.close()

    def handle_starttag(self, tag, attrs):
        value = dict(attrs).get('id')
        if value:
            self.ids.add(value)


def document_paths(site, lang):
    index = site / LANGS[lang].strip('/') / 'llms-chunks.json'
    return {urlsplit(row['url']).path for row in json.loads(index.read_text())['documents']}


def destinations(site, lang, pages):
    """Resolve aliases directly. Do not count a redirect as another article."""
    redirects = {}
    for section in ('dbms', 'dbms-9.0'):
        root = site / LANGS[lang].strip('/') / section
        for file in root.rglob('index.html'):
            path = '/' + file.parent.relative_to(site).as_posix() + '/'
            if path in pages:
                continue
            target = canonical(file.read_text())
            if target not in pages:
                raise ValueError(f'{path} points to {target!r}, not a canonical document')
            redirects[path] = target
    return redirects


def compare(original, current):
    for lang, section in SITES.items():
        # Permit only the documented changes to Neo paths outside the DBMS.
        def other_products(site):
            sitemap = site / lang / 'sitemap.xml'
            urls = {urlsplit(el.text).path for el in ET.parse(sitemap).iter() if el.tag.endswith('}loc')}
            search = json.loads((site / f'{lang}.search-data.json').read_text())
            return tuple({p for p in collection if not p.startswith(section)} for collection in (urls, search))

        neo = LANGS[lang] + 'neo/'
        former = {neo + 'sql/' + topic for topic in (
            '', 'tag-table/', 'tag-stat/', 'rollup/', 'outlier-remove/', 'remove-duplicate/',
            'storage-size/', 'backup-mount/')}
        additions = Path(__file__).resolve().parents[1] / 'neo/field-pages.txt'
        new_guides = {neo + route + '/' for route in additions.read_text().splitlines()}
        datasets = {neo + 'cookbook/' + slug + '/' for slug in CASES}
        for prior, present in zip(other_products(original), other_products(current)):
            if former <= prior and not former & present:
                prior = (prior - former) | {neo + 'getting-started/sql-editor/'}
            if not prior.intersection(new_guides) and present.intersection(new_guides):
                prior |= new_guides
            if not prior.intersection(datasets) and datasets <= present:
                prior |= datasets
            if prior != present:
                raise SystemExit(f'{lang}: non-DBMS search or sitemap paths changed')
        before, after = (document_paths(site, lang) for site in (original, current))
        previous = destinations(original, lang, before)
        redirects = destinations(current, lang, after)
        for old, target in previous.items():
            expected = redirects.get(target, target)
            if redirects.get(old, old) != expected:
                raise SystemExit(f'{old} should point to {expected}')
        checked = 0
        for old in sorted(before):
            new = redirects.get(old, old)
            if new not in after:
                raise SystemExit(f'No replacement for {old}')
            first = (original / old.lstrip('/') / 'index.html').read_text()
            second = (current / new.lstrip('/') / 'index.html').read_text()
            ids = Sections(first).ids
            missing = ids - Sections(second).ids
            if missing:
                raise SystemExit(f'{old} → {new}: missing bookmark targets {sorted(missing)[:10]}')
            checked += len(ids)
        print(f'{lang}: {len(before)} → {len(after)} pages, {len(before - after)} moved, '
              f'{len(previous)} earlier aliases, {checked} bookmarks retained')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('baseline', type=Path)
    parser.add_argument('candidate', type=Path)
    parser.add_argument('--logs', nargs=2, type=Path, metavar=('PREVIOUS', 'CURRENT'))
    args = parser.parse_args()
    compare(args.baseline, args.candidate)
    if args.logs:
        first, current = map(warnings, args.logs)
        print(f'Hugo warnings: {sum(first.values())} before, {sum(current.values())} after')
        additional = current - first
        if additional:
            raise SystemExit(f'New warnings: {additional}')
