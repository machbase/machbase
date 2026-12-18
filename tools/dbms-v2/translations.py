"""Check corresponding pages, versions, downloads and SQL across DBMS v2 locales.

The SQL check allows translated sample strings. Execute the examples against a
practice database to verify row contents and any changes in search ranking.
"""
from collections import Counter
import csv
import json
from pathlib import Path
import re

import yaml

from check import ROOT, HANGUL, LANGS, SITES, public_name


CONTENT = ROOT / 'content/dbms-v2'
ASSETS = ROOT / 'static/assets'
REVIEW = ROOT / 'review/dbms-v2'
MAP = json.loads((ROOT / 'data/dbms-v2/anchors.json').read_text())
REVERSE = {path: {v: k for k, v in mapping.items()} for path, mapping in MAP.items()}
META = ('weight', 'toc', 'type', 'hiddenNav', 'layout', 'nextstep', 'lab', 'labs')
LINK = re.compile(r'\]\(([^()\s]+)(?:\s+"[^"]*")?\)')
FENCE = re.compile(r'(?ms)^[ \t]*(\x60{3}|~{3})([^\n]*?)\n(.*?)^[ \t]*\1[ \t]*$')
MACRO = re.compile(r'{{[<%]\s+([a-zA-Z0-9_-]+)')
NOTICE = re.compile(r'{{<\s+(dbms_(?:since|version_status)(?:\s+"[^"]+")*)\s+>}}')
QUOTED = r"""'(?:[^']|'')*'|["](?:[^"]|"")*["]"""
LITERAL = re.compile(QUOTED)
SQL_PART = re.compile(QUOTED + r'|--[^\n]*|/\*.*?\*/', re.S)
# A log message in English in the Korean quick start has a Japanese counterpart.
LOG_EVENT = ("'service started'", "'サービスを開始しました'")


def original_url(url, language, route):
    """Map locale-specific links to the same destination in the source manual."""
    path, sep, fragment = url.partition('#')
    download = f'/assets/dbms-v2/{language}/'
    if path.startswith(download):
        relative = path.removeprefix(download)
        if relative.startswith('9.0/'):
            path = '/assets/dbms-9.0/' + relative[4:]
        else:
            path = '/assets/dbms-v2/' + relative
    base = LANGS[language]
    if path.startswith(SITES[language]):
        path = SITES['kr'] + path.removeprefix(SITES[language])
    elif language != 'kr' and path.startswith(base) and not (
            path.startswith(('/images/', '/assets/')) or path.endswith('.txt')):
        path = LANGS['kr'] + path.removeprefix(base)
    if sep and language != 'kr':
        dest = path.removeprefix(SITES['kr']) if path else route
        fragment = REVERSE.get(dest, {}).get(fragment, fragment)
    return path + sep + fragment


def normalized_sql(block):
    text = re.sub(r'(?m)^\s*(?:Mach>\s*)?--.*$', '', block)
    text = SQL_PART.sub(lambda m: ' ' if m[0].startswith(('--', '/*')) else m[0], text)
    return ' '.join(text.split())


def compare_sql(kr, other, file):
    if len(kr) != len(other):
        raise ValueError(f'{file} SQL block count differs')
    translated = 0
    for number, (left, right) in enumerate(zip(kr, other), 1):
        if left == right:
            continue
        if LITERAL.sub('?', left) != LITERAL.sub('?', right):
            raise ValueError(f'{file} SQL block {number} differs outside a literal')
        for a, b in zip(LITERAL.findall(left), LITERAL.findall(right), strict=True):
            if a == b:
                continue
            if file.name == 'quick-start.ja.md' and (a, b) == LOG_EVENT:
                continue
            if not HANGUL.search(a):
                raise ValueError(f'{file} SQL block {number} differs in {a[:50]}')
        translated += 1
    return translated


def read_page(file, language):
    route = public_name(file, CONTENT, '')
    _, header, text = file.read_text(encoding='utf-8').split('---', 2)
    meta = yaml.safe_load(header)
    blocks = [(m[2].strip().split(' ')[0].lower(), m[3]) for m in FENCE.finditer(text)]
    raw = FENCE.sub('', text)
    for link in LINK.findall(raw):
        if not link.startswith('/assets/'):
            continue
        prefix = '/assets/dbms-9.0/' if link.startswith('/assets/dbms-9.0/') else '/assets/dbms-v2/'
        if not link.startswith(prefix) or link.startswith('/assets/dbms-v2/' + language + '/'):
            continue
        rel = link.removeprefix(prefix).partition('#')[0]
        name = ('9.0/' if prefix == '/assets/dbms-9.0/' else '') + rel
        if (ASSETS / 'dbms-v2' / language / name).is_file():
            raise ValueError(f'{file} use the localized download for {name}')
    return {
        'metadata': tuple(meta.get(name) for name in META),
        'original': original_url(meta.get('original', ''), language, route),
        'version markers': NOTICE.findall(text),
        'shortcodes': MACRO.findall(text),
        'links': sorted(original_url(s, language, route) for s in LINK.findall(raw)),
        'headings': [len(h) for h in re.findall('(?m)^(#+) ', raw)],
        'code blocks': [kind for kind, _ in blocks],
        'SQL': [normalized_sql(s) for kind, s in blocks if kind == 'sql'],
    }


def check_reviews():
    source_paths = []
    for lang, base in SITES.items():
        name = 'examples.csv' if lang == 'kr' else f'examples-{lang}.csv'
        with (REVIEW / name).open(encoding='utf-8-sig', newline='') as f:
            rows = list(csv.reader(f))[1:]
        if len(rows) != 496 or any(len(row) != 6 or not row[2].startswith(base) for row in rows):
            raise ValueError(f'{name} check example coverage and URLs')
        urls = [original_url(row[2], lang, '') for row in rows]
        if lang == 'kr':
            source_paths = urls
        elif urls != source_paths:
            raise ValueError(f'{name} example destinations differ from Korean')
        if sorted(Counter(row[4] for row in rows).values()) != [71, 425]:
            raise ValueError(f'{name} review observed diagnostics')


def main():
    sources = sorted(CONTENT.rglob('*.kr.md'))
    counts, changed = Counter(), Counter()
    for source in sources:
        original = read_page(source, 'kr')
        counts.update({k: len(v) for k, v in original.items() if isinstance(v, list)})
        for lang in ('en', 'ja'):
            file = source.with_name(source.name[:-5] + lang + '.md')
            translated = read_page(file, lang)
            for key, content in original.items():
                if key == 'SQL':
                    changed[lang] += compare_sql(content, translated[key], file)
                elif translated[key] != content:
                    raise ValueError(f'{file} check {key}')
    check_reviews()
    print(f'{len(sources)} corresponding pages per locale')
    print(', '.join(f'{v} {k}' for k, v in counts.items()))
    print(f'SQL blocks with translated literals — en {changed["en"]}, ja {changed["ja"]}')


if __name__ == '__main__':
    main()
