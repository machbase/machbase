"""Validate historical URLs and version coverage without a second content tree.

The migration CSVs retain the former titles, paths and notice counts. --write
updates the published paths and titles after a page move, preserving that history.
"""
import argparse
from collections import Counter
import csv
from pathlib import Path
import re

import yaml

from check import ROOT, LANGS, SITES, REMOVED_ROUTES, public_name

DIRECTORY = ROOT / 'review/dbms'
CONTENT = ROOT / 'content/dbms'
TAGS = re.compile(r'\{\{< (dbms_(?:since|version_status)(?: "[^"]+")*) >\}\}')


def records(lang):
    pages, aliases = {}, {}
    for path in sorted(CONTENT.rglob(f'*.{lang}.md')):
        url = public_name(path, CONTENT, SITES[lang])
        _, header, body = path.read_text(encoding='utf-8').split('---', 2)
        fm = yaml.safe_load(header)
        if not all(k in fm for k in ('title', 'toc', 'weight', 'description')):
            raise ValueError(f'{path}: missing metadata')
        if fm.get('type') != 'dbms' or 'original' in fm or fm.get('excludeSearch'):
            raise ValueError(f'{path}: unexpected manual settings')
        if url in pages:
            raise ValueError(f'{path}: duplicate page at {url}')
        pages[url] = (fm, Counter(TAGS.findall(body)))
        for alias in fm.get('aliases', []):
            if not alias.startswith(('/dbms/', '/dbms-9.0/', '/neo/sql/')):
                raise ValueError(f'{path}: invalid alias {alias}')
            previous = LANGS[lang] + alias.lstrip('/')
            if previous in aliases:
                raise ValueError(f'{path}: duplicate alias {previous}')
            aliases[previous] = url
    conflicts = pages.keys() & aliases.keys()
    if conflicts:
        raise ValueError(f'Alias shadows an article: {sorted(conflicts)}')
    for url, (meta, _) in pages.items():
        if meta.get('nextstep') and SITES[lang] + meta['nextstep'].strip('/') + '/' not in pages:
            raise ValueError(f'{url}: invalid next step')
    return pages, aliases


def verify(lang, write):
    pages, aliases = records(lang)
    path = DIRECTORY / ('migration.csv' if lang == 'kr' else f'migration-{lang}.csv')
    with path.open(encoding='utf-8-sig', newline='') as f:
        header, *rows = csv.reader(f)
    old_paths = {row[1] for row in rows}
    if len(rows) != 353 or len(old_paths) != len(rows):
        raise ValueError(f'{path}: expected 353 retained former pages')
    for route in REMOVED_ROUTES:
        url = SITES[lang] + route
        if url in old_paths or url in pages or url in aliases:
            raise ValueError(f'{path}: removed manual route must return 404: {url}')
    canonical = set()
    for row in rows:
        original = row[1]
        current = aliases.get(original, original)
        related = [aliases.get(x, x) for x in row[8].split()]
        targets = [current, *related]
        if current in canonical or len(set(targets)) != len(targets):
            raise ValueError(f'{path}: duplicate mapping for {original}')
        canonical.add(current)
        tags = Counter()
        for target in targets:
            if target not in pages:
                raise ValueError(f'{path}: missing target {target} for {original}')
            tags.update(pages[target][1])
        for marker, required in zip(('dbms_since', '"changed"', '"unsupported"'), row[5:8]):
            if sum(n for k, n in tags.items() if marker in k) < int(required):
                raise ValueError(f'{original}: check {marker} notices at {targets}')
        values = [pages[current][0]['title'], current, str(len(related))]
        if not write and (row[2:5] != values or row[8] != ' '.join(related)):
            raise ValueError(f'{path}: stale details for {original}. Review changes before --write.')
        row[2:5] = values
        row[8] = ' '.join(related)
    if write:
        with path.open('w', encoding='utf-8-sig', newline='') as f:
            csv.writer(f, lineterminator='\n').writerows([header, *rows])
    count = sum(bool(fm.get('funcgroup')) for fm, _ in pages.values())
    print(f'{lang}: {len(pages)} pages, {len(old_paths & canonical)} unchanged, '
          f'{len(old_paths - canonical)} moved, {len(aliases)} aliases, {count} function examples')


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--write', action='store_true', help='refresh titles and links in migration CSVs')
    args = ap.parse_args()
    for language in LANGS:
        verify(language, args.write)
