"""Audit the three DBMS manuals in a clean Hugo build.

Run with --preview when the build includes DBMS and shared assets only.
No network, database, external modules or changes to the files are needed.
"""
import argparse
import csv
from collections import Counter
from functools import lru_cache
from html.parser import HTMLParser
from pathlib import Path
import re
import json
import sys
import xml.etree.ElementTree as ET
from zipfile import ZipFile
from urllib.parse import urlsplit, urljoin, unquote

ROOT = Path(__file__).resolve().parents[2]
LANGS = {'kr': '/kr/', 'en': '/', 'ja': '/ja/'}
SITES = {key: base + 'dbms/' for key, base in LANGS.items()}
REMOVED_ROUTES = ('connect/concepts-common/embedded/', 'development-tools-integration/concepts-common/embedded/')
MATERIAL = ROOT / 'static/assets/dbms'
CASES = {s['id'] for s in json.loads((ROOT / 'data/sectors.json').read_text())}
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
        self.canonical = []
        self.translations = set()
        self.old_sections = {}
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
        if tag == 'link' and a.get('rel') == 'canonical':
            self.canonical.append(urlsplit(a['href']).path)
        if tag == 'link' and a.get('rel') == 'alternate' and 'hreflang' in a:
            self.translations.add(urlsplit(a['href']).path)
        if 'data-page-anchor' in a:
            self.old_sections[a['id']] = a['data-page-anchor']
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
                if self.main and tag == 'a':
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
    if 'original:' in header or not raw.strip():
        errors.append((url, 'obsolete page metadata or empty page'))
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
        if lang != 'kr' and re.search(r'\]\(/kr/dbms/', download):
            errors.append((url, 'Korean route in localized Markdown'))
    if 'nextstep:' in header:
        step = re.search(r'^nextstep:\s*([^\s]+)', header, re.M)
        if not step or not (root / prefix.strip('/') / step[1].strip('/') / 'index.html').is_file():
            errors.append((url, 'next step'))
    if rel != 'reference/support-scope-constraints/compatibility-version/' and re.search(
            r'\b(?:LIST\s+STAGE|INCLUDING\s+STAGES)\b', raw, re.I):
        errors.append((url, 'retired stage syntax outside compatibility history'))
    stage_downloads = {
        'stage/first/': ['10-personal'],
        'stage/personal/': ['11-archive'],
        'stage/internal/': ['12-share', '13-shared-read'],
        'stage/backup/': ['06-register', '07-backup', '09-cleanup'],
        'files/stage-analysis/': ['08-analyze'],
    }
    for stem in stage_downloads.get(rel, []):
        sql = (MATERIAL / 'stage' / (stem + '.sql')).read_text()
        if f'(/assets/dbms/stage/{stem}.sql)\n\n```sql\n{sql}```' not in raw:
            errors.append((url, 'stage tutorial SQL differs from download', stem))
    if rel == 'stage/transfer/':
        for name in ('sensor.csv', '01-put-get.msql', '02-validate.sql', '02-load.sql',
                     '04-share.sql', '05-shared.msql'):
            example = MATERIAL / 'stage/transfer' / name
            if example.read_text() not in raw or '/assets/dbms/stage/transfer/' + name not in raw:
                errors.append((url, 'transfer sample differs from download', name))
    if rel == 'cookbook/stage-transfer/':
        steps = re.findall(r'(?ms)^```(?:sql|text)\n(.*?)^```', raw)
        if '\n'.join(steps).split() != (MATERIAL / 'stage/transfer/03-convert.msql').read_text().split():
            errors.append((url, 'Parquet round trip differs from machsql script'))
    if rel == 'stage/listing/':
        # The pagination exercise has a separate download.
        examples = raw.partition('{#browse}')[2].partition('{#open-file}')[0]
        blocks = re.findall(r'(?ms)^`{3}sql\n(.*?)^`{3}', examples)
        sql = (MATERIAL / 'stage/select-stage.sql').read_text()
        if not blocks or '\n'.join(blocks).strip() != sql.strip():
            errors.append((url, 'stage SELECT download differs from the examples'))
    if rel.startswith('cookbook/') and not f.name.startswith('_index'):
        name = 'cookbook/' + rel.rstrip('/').split('/')[-1] + '.sql'
        blocks = re.findall(r'(?ms)^\x60{3}sql\n(.*?)^\x60{3}', raw)
        slug = Path(name).stem
        if slug in CASES:
            folder = ROOT / 'static/assets/examples' / slug
            files = ['schema.sql', 'verify.sql', 'analysis.sql', 'detail.sql']
            if slug == 'energy':
                files.append('rollup.sql')
            if len(blocks) != len(files):
                errors.append((url, 'expected schema, verification and analysis SQL'))
            for filename, block in zip(files, blocks):
                example = folder / filename
                source = example.read_text().strip() if example.is_file() else ''
                if filename == 'schema.sql':
                    source = source.partition(';')[0] + ';'
                if block.strip() != source or '/assets/examples/' + slug + '/' + filename not in raw:
                    errors.append((url, 'SQL download or excerpt differs', filename))
        else:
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
    if re.search(r'<meta[^>]*noindex', text) or '/dbms-v2/' in text:
        errors.append((url, 'obsolete preview settings'))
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
    if doc.canonical != [url] or doc.translations != {base + rel for base in SITES.values()}:
        errors.append((url, 'canonical or language links'))
    for key, dest in doc.old_sections.items():
        if not dest or dest not in doc.ids:
            errors.append((url, 'invalid bookmark', key, dest))
    expected = sorted((key, base + rel) for key, base in SITES.items())
    if doc.pickers != [lang] or doc.current != [lang] or sorted(doc.languages) != expected:
        errors.append((url, 'language selection', doc.pickers, doc.current, doc.languages))
    for src in doc.missing_alt:
        errors.append((url, 'missing alt', src))
    return doc, has_md, header, raw


def review_links():
    """Include example links and test routes that have no incoming site links."""
    folder = ROOT / 'review/dbms'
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
        yield 'review/dbms/README.md', link


def public_outputs(root, lang, prefix, paths, errors):
    """Only canonical pages belong in search, sitemaps and the three LLM outputs."""
    folder = root / LANGS[lang].strip('/')
    for route in REMOVED_ROUTES:
        path = folder / 'dbms' / route
        if path.exists() or path.with_suffix('.md').exists() or path.with_suffix('.html').exists():
            errors.append((lang, 'removed manual route still published', route))
    sitemap = root / lang / 'sitemap.xml'
    search = root / (lang + '.search-data.json')
    feed = folder / 'dbms/index.xml'
    files = [folder / name for name in ('llms.txt', 'llms-full.txt', 'llms-chunks.json')]
    for file in [sitemap, search, feed, *files]:
        if not file.is_file():
            errors.append((lang, 'missing public output', str(file)))
            return
        body = file.read_text()
        if any(route in body for route in REMOVED_ROUTES):
            errors.append((lang, 'removed manual route in index', str(file)))
        if '/dbms-v2/' in body:
            errors.append((lang, 'preview address in public output', str(file)))
    if urlsplit(ET.parse(feed).findtext('channel/link', '')).path != prefix:
        errors.append((lang, 'RSS channel points to another manual'))
    if (folder / 'dbms-v2').exists():
        errors.append((lang, 'obsolete preview directory in build'))
    urls = {urlsplit(e.text).path for e in ET.parse(sitemap).iter() if e.tag.endswith('}loc')}
    index = json.loads(search.read_text())
    for name, records in [('sitemap', urls), ('site search', set(index))]:
        actual = {path for path in records if path.startswith(prefix)}
        if paths != actual:
            errors.append((lang, name, 'unexpected or missing pages', sorted(actual ^ paths)[:8]))

    catalog, text, meta = [p.read_text() for p in files]
    if prefix not in catalog or re.search(r'\{\{[<%]', text):
        errors.append((lang, 'check LLM index and Markdown expansion'))
    sections = re.split(r'(?m)^<!-- document: (\S+) -->$', text)
    bodies = {url: block.partition('\n---\n\n')[2].strip()
              for url, block in zip(sections[1::2], sections[2::2])}
    index = json.loads(meta)
    documents = index['documents']
    if (set(bodies) != paths or len(sections) != len(paths) * 2 + 1
            or len(documents) != index['document_count'] or len(documents) != len(paths)
            or index['language'] != lang or {urlsplit(d['url']).path for d in documents} != paths):
        errors.append((lang, 'LLM document coverage'))
    for entry in documents:
        url = urlsplit(entry['url']).path
        md = root / urlsplit(entry['markdown_url']).path.lstrip('/')
        if (entry['id'] != url.rstrip('/') or not md.is_file()
                or md.read_text().strip() != bodies.get(url)):
            errors.append((lang, 'LLM text differs from Markdown', url))
    for section in ('neo', 'dbms-8.5', 'apps'):
        page = folder / section / 'index.html'
        previous = page.read_text()
        if prefix not in Probe(previous).links or '/dbms-v2/' in previous:
            errors.append((str(page.relative_to(root)), 'DBMS navigation'))


def check(root, preview=False):
    errors, warnings = [], []
    # The interactive browser uses these two small CSVs to reproduce the ZIP in memory.
    stage = MATERIAL / 'stage'
    first, second = [(stage / name).read_bytes().replace(b'\r\n', b'\n')
                     for name in ('part-01.csv', 'part-02.csv')]
    entries = {'empty/': b'', 'ready.flag': b'', 'logs-old.csv': first}
    for folder in ('logs/', 'logs/shift-b/'):
        entries[folder + 'part-01.csv'] = first
        entries[folder + 'part-02.csv'] = second
    for sample in [*stage.glob('*.sql'), *stage.glob('*.java')]:
        if re.search(r'\b(?:LIST\s+STAGE|INCLUDING\s+STAGES)\b', sample.read_text(), re.I):
            errors.append((sample.name, 'retired stage syntax in sample'))
    with ZipFile(stage / 'list-lab.zip') as lab:
        if sorted(lab.namelist()) != sorted(entries) or any(lab.read(k) != v for k, v in entries.items()):
            errors.append(('list-lab.zip', 'stage browser data differs from the archive'))
    audit, counts = {}, {}
    target = ROOT / 'content/dbms'
    aliases = {}
    for lang, prefix in SITES.items():
        paths, materials, rails, labs = set(), set(), set(), set()
        md = actions = guides = old_sections = 0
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
            old_sections += len(doc.old_sections)
            for previous in re.findall(r'^  - (/(?:dbms|dbms-9\.0|neo/sql)/\S*)$', header, re.M):
                alias = LANGS[lang] + previous.lstrip('/')
                if alias in aliases:
                    errors.append((alias, 'duplicate alias'))
                aliases[alias] = url
            guides += url.startswith(prefix + 'cookbook/') and not f.name.startswith('_index')
            materials.update(re.findall(r'\]\((/assets/dbms/(?:en/|ja/)?start/[^()\s]+)\)', raw))
            actions += len(re.findall(r'\{\{< dbms-lab ', raw))
            rails.update(doc.rails)
            labs.update(doc.labs)
        for file in (MATERIAL / 'backup').glob('[0-9][0-9]-*.sql'):
            reference = f'(/assets/dbms/backup/{file.name})\n\n```sql\n{file.read_text()}```'
            if not any(reference in article.read_text()
                       for article in (target / 'backup').glob(f'*.{lang}.md')):
                errors.append((lang, 'backup SQL differs from download', file.name))
        expected = set(json.loads((ROOT / 'data/dbms' / lang / 'grammar.json').read_text()))
        if expected != rails:
            errors.append((lang, 'diagrams', sorted(expected-rails), sorted(rails-expected)))
        search = json.loads((root / prefix.strip('/') / 'search.json').read_text())
        if {row['url'] for row in search} != paths or len(search) != len(paths):
            errors.append((lang, 'search index', len(search), len(paths)))
        counts[lang] = dict(aliases=sum(dest in paths for dest in aliases.values()), old_sections=old_sections,
                            pages=len(paths), markdown=md, cookbook=guides, start_assets=len(materials),
                            rails=len(rails), labs=len(labs), lab_placements=actions)
        if (len(labs), len(rails), guides) != (18, 81, 32):
            errors.append((lang, 'unexpected lab / grammar / recipe coverage'))
    for old, dest in aliases.items():
        file = root / old.lstrip('/') / 'index.html'
        if old in audit or not file.exists() or Probe(file.read_text()).canonical != [dest]:
            errors.append((old, 'missing or incorrect redirect', dest))
    # Cross-language switching must map every named section, including legacy HTML anchors.
    anchors = json.loads((ROOT / 'data/dbms/anchors.json').read_text())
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
                if p in aliases:
                    errors.append((url, 'link points to a redirect', link))
                if link in doc.targets and p in audit and not p.startswith(prefix):
                    errors.append((url, 'link to another DBMS locale', link))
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
        path = aliases.get(path, path)
        if path in audit:
            if anchor and anchor not in audit[path].ids:
                errors.append((source, 'unreachable review section', link))
        elif path.startswith(tuple(SITES.values())) or (not preview and not local_file(path).is_file()):
            errors.append((source, 'missing review target', link))
    if not preview:
        for lang, prefix in SITES.items():
            paths = {url for url in audit if url.startswith(prefix)}
            public_outputs(root, lang, prefix, paths, errors)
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
