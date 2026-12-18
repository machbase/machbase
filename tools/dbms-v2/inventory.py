"""Write or validate the one-row-per-Korean-original review map (requires PyYAML)."""
from __future__ import annotations

import argparse
from collections import Counter, defaultdict
import csv
import io
from pathlib import Path
import re
import sys
import yaml

from check import public_name, ROOT, ORIGINAL, PREFIX


OUTPUT = ROOT / 'review/dbms-v2/migration.csv'
TAGS = re.compile(r'\{\{< (dbms_(?:since|version_status)(?: "[^"]+")*) >\}\}')


def records(name, prefix):
    folder = ROOT / f'content/{name}'
    pages = {}
    for path in sorted(folder.rglob('*.kr.md')):
        url = public_name(path, folder, prefix)
        if url in pages:
            raise ValueError(f'{path}: duplicate route {url}')
        _, header, body = path.read_text(encoding='utf-8').split('---', 2)
        fm = yaml.safe_load(header)
        if not all(k in fm for k in ('title', 'toc', 'weight')):
            raise ValueError(f'{path}: missing metadata')
        pages[url] = (fm, body)
    return pages


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--write', action='store_true', help='refresh migration.csv')
    args = ap.parse_args()
    before = records('dbms', ORIGINAL)
    after = records('dbms-v2', PREFIX)
    edges = defaultdict(list)
    changes = Counter()
    for route, (fm, text) in after.items():
        if fm.get('type') != 'dbms-v2' or 'aliases' in fm:
            raise ValueError(f'{route}: check isolated page type and aliases')
        if 'original' in fm:
            edges[fm['original']].append(route)
        if fm.get('nextstep') and PREFIX + fm['nextstep'].strip('/') + '/' not in after:
            raise ValueError(f"{route}: unknown next step {fm['nextstep']}")
        changes.update(s for s in TAGS.findall(text) if 'version_status' in s)
    if edges.keys() != before.keys():
        raise ValueError(sorted(edges.keys() ^ before.keys()))
    result = io.StringIO(newline='')
    writer = csv.writer(result, lineterminator='\n')
    writer.writerow(['기존 통합본 제목', '기존 경로', '통합v2 제목', '대표 경로', '함께 연결한 문서 수',
                     '기존 최소 버전 표시 수', '기존 동작 변경 표시 수', '기존 지원 종료 표시 수', '관련 문서'])
    before_tags = Counter()
    for old, (meta, body) in before.items():
        primary = [url for url in edges[old] if not after[url][0].get('hiddenNav')]
        if len(primary) != 1:
            raise ValueError((old, primary))
        root = primary[0]
        # The former chapter table and guide to badges have their own reading paths.
        supplements = [url for url in edges[old] if url != root]
        if old == ORIGINAL:
            supplements += [PREFIX + 'reference/manual-map/', PREFIX + 'release-notes/']
        targets = [root, *supplements]
        prior = Counter(TAGS.findall(body))
        current = Counter(tag for url in targets for tag in TAGS.findall(after[url][1]))
        if prior - current:
            raise ValueError(f'{old}: check version coverage {prior - current}')
        before_tags.update(prior)
        writer.writerow([meta['title'], old, after[root][0]['title'], root, len(supplements),
                         sum(n for k, n in prior.items() if k.startswith('dbms_since')),
                         sum(n for k, n in prior.items() if '"changed"' in k),
                         sum(n for k, n in prior.items() if '"unsupported"' in k),
                         ' '.join(supplements)])
    print(f'{len(before)} original routes • {len(after)} v2 routes • '
          f'{sum(bool(m.get("funcgroup")) for m, _ in after.values())} function examples')
    print('prior version notes:', dict(before_tags))
    print('current status notes:', dict(changes))
    expected = result.getvalue()
    if args.write:
        OUTPUT.parent.mkdir(exist_ok=True, parents=True)
        OUTPUT.write_text(expected, encoding='utf-8-sig')
    elif not OUTPUT.is_file() or OUTPUT.read_text(encoding='utf-8-sig') != expected:
        sys.exit('Update the source map after reviewing the route changes. Use --write.')


if __name__ == '__main__':
    main()
