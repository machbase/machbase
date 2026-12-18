"""Audit the three DBMS v2 manuals in a clean Hugo build.

Run with --preview when the build includes v2 and shared assets only.
No network, database, external modules or changes to the files are needed.
"""
import argparse
import csv
from collections import Counter, defaultdict
from functools import lru_cache
from html.parser import HTMLParser
from pathlib import Path
import re
import json
import sys
from urllib.parse import urlsplit, urljoin, unquote

ROOT = Path(__file__).resolve().parents[2]
LANGS = {'kr': '/kr/', 'en': '/', 'ja': '/ja/'}
SITES = {key: base + 'dbms-v2/' for key, base in LANGS.items()}
MATERIAL = ROOT / 'static/assets/dbms-v2'
HANGUL = re.compile('[가-힣ㄱ-ㅎㅏ-ㅣ]')
# These lessons exercise the Korean tokenizer, character lengths or encoding.
LANGUAGE_EXAMPLES = {
    'sql/functions/blob-to-text/', 'sql/functions/text-to-blob/', 'sql/functions/cast/',
    'sql/types/', 'tables/log/text-search-keyword-index/', 'files/read/sql-source/'
}
# Hugo also includes the examples in the combined function reference.
GENERATED_LANGUAGE_EXAMPLES = LANGUAGE_EXAMPLES | {'sql/functions/functions-full/'}


class Probe(HTMLParser):
    def __init__(self, text):
        super().__init__()
        self.ids = set()
        self.links = set()
        self.missing_alt = []
        self.targets = set()
        self.main = False
        self.hangul_in_main = False
        self.rails = set()
        self.labs = set()
        self.tags = Counter()
        self.dups = set()
        self.search = ''
        self.pickers = []
        self.languages = []
        self.current = []
        self.anchors = {}
        self.feed(text)
        self.close()

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        self.tags[tag] += 1
        if tag == 'main':
            self.main = True
        if tag == 'body':
            self.search = a.get('data-search', '')
        if tag == 'details' and 'language-picker' in a.get('class', '').split():
            self.pickers.append(a.get('data-lang'))
            self.anchors = json.loads(a.get('data-anchors', '{}'))
        if tag == 'a' and 'data-lang' in a:
            self.languages.append((a.get('data-lang'), a.get('href')))
            if a.get('aria-current') == 'true':
                self.current.append(a['data-lang'])
        if a.get('id'):
            if a['id'] in self.ids:
                self.dups.add(a['id'])
            self.ids.add(a['id'])
            if tag == 'figure' and a['id'].startswith('rail-'):
                self.rails.add(a['id'][5:])
        if a.get('data-lab'):
            self.labs.add(a['data-lab'])
        if tag == 'img' and 'alt' not in a:
            self.missing_alt.append(a.get('src'))
        for key in ('src', 'href'):
            if a.get(key):
                self.links.add(a[key])
                if self.main and tag == 'a' and 'compare' not in a.get('class', ''):
                    self.targets.add(a[key])

    def handle_data(self, data):
        if self.main and not self.hangul_in_main and HANGUL.search(data):
            self.hangul_in_main = True

    def handle_endtag(self, tag):
        if tag == 'main':
            self.main = False


def public_name(p, root, prefix):
    path = p.relative_to(root).as_posix().rsplit('.', 2)[0]
    if path == '_index':
        return prefix
    return prefix + path.removesuffix('/_index').removesuffix('/index') + '/'


def localized_file(lang, relative):
    local = MATERIAL / lang / relative
    return local if local.is_file() else MATERIAL / relative


def audit_page(root, f, prefix, lang, url, errors):
    rel = url.removeprefix(prefix)
    page = root / url.lstrip('/') / 'index.html'
    _, header, raw = f.read_text(encoding='utf-8').split('---', 2)
    if not all(re.search('^' + key + ':', header, re.M) for key in ('title', 'weight', 'toc')):
        errors.append((url, 'missing metadata'))
    if 'aliases:' in header or not raw.strip():
        errors.append((url, 'unexpected alias or empty page'))
    if lang != 'kr' and bool(HANGUL.search(raw)) != (rel in LANGUAGE_EXAMPLES):
        errors.append((url, 'check Korean examples and untranslated source text'))
    if re.search(r'pgwire|postgresql.{0,40}(?:client|클라이언트|クライアント)', raw, re.I):
        errors.append((url, 'out-of-scope client documentation'))
    if not page.is_file():
        errors.append((url, 'missing page'))
        return None
    # Page Markdown uses /guide.md and section Markdown uses /guide/index.md.
    md = page.with_suffix('.md') if f.name.startswith('_index.') else page.parent.with_suffix('.md')
    has_md = md.is_file()
    if not has_md:
        errors.append((url, 'missing Markdown'))
    else:
        download = md.read_text(encoding='utf-8')
        if not download.startswith('# ') or re.search(r'\{\{[<%]|ZgotmplZ|HAHAHUGO', download):
            errors.append((url, 'unexpanded Markdown'))
        if lang != 'kr' and bool(HANGUL.search(download)) != (rel in GENERATED_LANGUAGE_EXAMPLES):
            errors.append((url, 'check Korean examples in generated Markdown'))
        if lang != 'kr' and '/kr/dbms-v2/' in download:
            errors.append((url, 'Korean v2 route in localized Markdown'))
    if 'nextstep:' in header:
        step = re.search(r'^nextstep:\s*([^\s]+)', header, re.M)
        if not step or not (root / prefix.strip('/') / step[1].strip('/') / 'index.html').is_file():
            errors.append((url, 'next step'))
    if rel.startswith('cookbook/') and not f.name.startswith('_index'):
        name = 'cookbook/' + rel.rstrip('/').split('/')[-1] + '.sql'
        blocks = re.findall(r'(?ms)^\x60{3}sql\n(.*?)^\x60{3}', raw)
        example = localized_file(lang, name)
        if not example.exists() or not blocks or example.read_text().strip() != blocks[0].strip():
            errors.append((url, 'SQL download does not match first example'))
        if '/' + example.relative_to(ROOT / 'static').as_posix() not in raw:
            errors.append((url, 'missing link to SQL download'))
    if rel.startswith('ai-search/'):
        scripts = set(re.findall(r'\]\((/assets/[^()\s]*?/89_[A-Za-z_]+\.(?:sql|py))\)', raw))
        for link in sorted(scripts):
            script = ROOT / 'static' / link.lstrip('/')
            if not script.is_file() or script.read_text(encoding='utf-8').strip() not in raw:
                errors.append((url, 'example differs from download', link))
    text = page.read_text(encoding='utf-8')
    if not re.search(r'<meta\s+name="?robots"?\s+content="?noindex,nofollow', text):
        errors.append((url, 'missing review robots directive'))
    for marker in ('ZgotmplZ', 'HAHAHUGOSHORTCODE', '<no value>', '&lt;no value&gt;'):
        if marker in text:
            errors.append((url, marker))
    doc = Probe(text)
    if lang != 'kr' and doc.hangul_in_main != (rel in GENERATED_LANGUAGE_EXAMPLES):
        errors.append((url, 'check Korean examples in generated HTML'))
    if doc.tags['main'] != 1 or doc.tags['h1'] != 1:
        errors.append((url, 'expected one main and one h1', doc.tags['h1']))
    if doc.dups:
        errors.append((url, 'duplicate id', sorted(doc.dups)[:6]))
    if doc.search != prefix + 'search.json':
        errors.append((url, 'wrong search path', doc.search))
    expected = sorted((key, base + rel) for key, base in SITES.items())
    if doc.pickers != [lang] or doc.current != [lang] or sorted(doc.languages) != expected:
        errors.append((url, 'language selection', doc.pickers, doc.current, doc.languages))
    for src in doc.missing_alt:
        errors.append((url, 'missing alt', src))
    return doc, has_md, header, raw


def review_links():
    """Include example links and test routes that have no incoming site links."""
    folder = ROOT / 'review/dbms-v2'
    for file in sorted(folder.glob('examples*.csv')):
        with file.open(encoding='utf-8-sig', newline='') as stream:
            reader = csv.reader(stream)
            next(reader)
            for n, row in enumerate(reader, start=2):
                yield f'{file.name}:{n}', row[2]
    for file in sorted(folder.glob('migration*.csv')):
        with file.open(encoding='utf-8-sig', newline='') as stream:
            reader = csv.reader(stream)
            next(reader)
            for n, row in enumerate(reader, start=2):
                for link in (row[1], row[3], *row[8].split()):
                    yield f'{file.name}:{n}', link
    readme = (folder / 'README.md').read_text(encoding='utf-8')
    for link in re.findall(r'\]\(http://localhost:\d+(/[^)\s]*)\)', readme):
        yield 'review/dbms-v2/README.md', link



def check(root, preview=False):
    errors, warnings = [], []
    audit, counts = {}, {}
    source = ROOT / 'content/dbms'
    target = ROOT / 'content/dbms-v2'
    mapped = defaultdict(list)
    for lang, prefix in SITES.items():
        original = LANGS[lang] + 'dbms/'
        originals = {public_name(f, source, original) for f in source.rglob(f'*.{lang}.md')}
        paths, materials, rails, labs = set(), set(), set(), set()
        md = actions = guides = 0
        for f in sorted(target.rglob(f'*.{lang}.md')):
            url = public_name(f, target, prefix)
            result = audit_page(root, f, prefix, lang, url, errors)
            if not result:
                continue
            doc, has_md, header, raw = result
            if url in audit:
                errors.append((url, 'colliding path'))
            audit[url] = doc
            paths.add(url)
            md += has_md
            origin = re.search(r'^original: (\S+)', header, re.M)
            if origin:
                if origin[1] not in originals:
                    errors.append((url, 'invalid source', origin[1]))
                mapped[origin[1]].append(url)
            guides += url.startswith(prefix + 'cookbook/') and not f.name.startswith('_index')
            materials.update(re.findall(r'\]\((/assets/dbms-v2/(?:en/|ja/)?start/[^()\s]+)\)', raw))
            actions += len(re.findall(r'\{\{< v2-lab ', raw))
            rails.update(doc.rails)
            labs.update(doc.labs)
        for prev in sorted(originals - mapped.keys()):
            errors.append((prev, 'unmapped original'))
        expected = set(json.loads((ROOT / 'data/dbms-v2' / lang / 'grammar.json').read_text()))
        if expected != rails:
            errors.append((lang, 'diagrams', sorted(expected-rails), sorted(rails-expected)))
        search = json.loads((root / prefix.strip('/') / 'search.json').read_text())
        if {row['url'] for row in search} != paths or len(search) != len(paths):
            errors.append((lang, 'search index', len(search), len(paths)))
        counts[lang] = dict(original=len(originals), mapped=len(originals & mapped.keys()),
                            pages=len(paths), markdown=md, cookbook=guides, start_assets=len(materials),
                            rails=len(rails), labs=len(labs), lab_placements=actions)
        if (len(labs), len(rails), guides) != (14, 65, 25):
            errors.append((lang, 'unexpected lab / grammar / recipe coverage'))
    # Cross-language switching must map every named section, including legacy HTML anchors.
    anchors = json.loads((ROOT / 'data/dbms-v2/anchors.json').read_text())
    for url, source_page in audit.items():
        if not url.startswith(SITES['kr']):
            continue
        rel = url.removeprefix(SITES['kr'])
        mapping = anchors.get(rel, {})
        if len(set(mapping.values())) != len(mapping):
            errors.append((url, 'ambiguous section links'))
        for lang, base in SITES.items():
            page = audit.get(base + rel)
            if not page or page.anchors != mapping:
                errors.append((base + rel, 'missing language or section map'))
                continue
            for key, value in mapping.items():
                if key not in source_page.ids or (lang != 'kr' and value not in page.ids):
                    errors.append((base + rel, 'unreachable language target', key, value))
            if (page.rails, page.labs) != (source_page.rails, source_page.labs):
                errors.append((base + rel, 'missing diagrams or lab'))

    @lru_cache(maxsize=None)
    def local_file(path):
        p = root / path.lstrip('/')
        return p if p.is_file() else p / 'index.html'

    @lru_cache(maxsize=None)
    def external_ids(path):
        return Probe(local_file(path).read_text()).ids

    for lang, prefix in SITES.items():
        original = LANGS[lang] + 'dbms/'
        seen = set()
        assets = 0
        for url, doc in audit.items():
            if not url.startswith(prefix):
                continue
            for link in doc.links:
                u = urlsplit(urljoin(url, link))
                if (u.netloc and u.netloc != 'docs.machbase.com') or u.scheme not in ('', 'https', 'http'):
                    continue
                p, fragment = unquote(u.path), unquote(u.fragment)
                if p.startswith(original) and p.endswith('/') and link in doc.targets and url not in mapped.get(p, []):
                    warnings.append((url, 'cross-manual reader link', link))
                if link in doc.targets and p.startswith(tuple(SITES.values())) and not p.startswith(prefix):
                    errors.append((url, 'link to another v2 locale', link))
                if preview and not p.startswith((*SITES.values(), '/assets/', '/images/')):
                    continue
                if p in audit:
                    if fragment and fragment not in audit[p].ids:
                        errors.append((url, 'fragment', link))
                elif not local_file(p).is_file():
                    errors.append((url, 'path', link))
                elif fragment and local_file(p).suffix == '.html' and fragment not in external_ids(p):
                    errors.append((url, 'external fragment', link))
                assets += p.startswith('/assets/')
                seen.add(link)
        counts[lang].update(links=len(seen), asset_references=assets)
    for source, link in review_links():
        u = urlsplit(link)
        path, anchor = unquote(u.path), unquote(u.fragment)
        if path in audit:
            if anchor and anchor not in audit[path].ids:
                errors.append((source, 'unreachable review section', link))
        elif path.startswith(tuple(SITES.values())) or (not preview and not local_file(path).is_file()):
            errors.append((source, 'missing review target', link))
    if not preview:
        for lang, prefix in SITES.items():
            folder = root / LANGS[lang].strip('/')
            paths = [folder / name for name in
                     ('llms.txt', 'llms-full.txt', 'llms-chunks.json', 'sitemap.xml')]
            for f in paths + [root / (lang + '.search-data.json')]:
                if not f.is_file():
                    errors.append((str(f.relative_to(root)), 'missing production output'))
                elif '/dbms-v2/' in f.read_text():
                    errors.append((str(f.relative_to(root)), 'review page in production output'))
            for section in ('neo', 'dbms', 'dbms-8.5'):
                page = folder / section / 'index.html'
                previous = page.read_text()
                if previous.count(prefix) < 2:
                    errors.append((page.relative_to(root).as_posix(), 'missing original-to-v2 navigation'))
                if re.search(re.escape(prefix) + r'[a-z0-9]', previous):
                    errors.append((page.relative_to(root).as_posix(), 'v2 tree in original sidebar'))
    return {'counts': counts, 'issues': errors, 'warnings': warnings}


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('public', type=Path)
    ap.add_argument('--preview', action='store_true')
    ap.add_argument('--json', action='store_true')
    args = ap.parse_args()
    report = check(args.public, args.preview)
    if args.json:
        print(json.dumps(report, indent=2, ensure_ascii=False))
    else:
        for lang, counts in report['counts'].items():
            print(lang, counts)
        for group in ('issues', 'warnings'):
            print(group, len(report[group]))
            for issue in report[group][:30]:
                print(*issue)
    sys.exit(int(bool(report['issues'])))
