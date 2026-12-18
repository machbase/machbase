"""Write or validate the three one-row-per-original review maps (requires PyYAML)."""
from __future__ import annotations

import argparse
from collections import Counter, defaultdict
import csv
import io
from pathlib import Path
import re
import sys
import yaml

from check import public_name, ROOT, LANGS, SITES


DIRECTORY = ROOT / 'review/dbms-v2'
HEADERS = {
    'kr': ['기존 통합본 제목', '기존 경로', '통합v2 제목', '대표 경로', '함께 연결한 문서 수',
           '기존 최소 버전 표시 수', '기존 동작 변경 표시 수', '기존 지원 종료 표시 수', '관련 문서'],
    'en': ['Original title', 'Original URL', 'New title', 'Primary URL', 'Related pages',
           'Version notices', 'Behavior changes', 'End of support notices', 'Related URLs'],
    'ja': ['元のタイトル', '元のパス', '統合 v2 のタイトル', '主なパス', '関連文書数',
           '最低バージョンの表示数', '動作変更の表示数', 'サポート終了の表示数', '関連文書'],
}
TAGS = re.compile(r'\{\{< (dbms_(?:since|version_status)(?: "[^"]+")*) >\}\}')


def records(name, prefix, lang):
    folder = ROOT / f'content/{name}'
    pages = {}
    for path in sorted(folder.rglob(f'*.{lang}.md')):
        url = public_name(path, folder, prefix)
        if url in pages:
            raise ValueError(f'{path}: duplicate route {url}')
        _, header, body = path.read_text(encoding='utf-8').split('---', 2)
        fm = yaml.safe_load(header)
        if not all(k in fm for k in ('title', 'toc', 'weight')):
            raise ValueError(f'{path}: missing metadata')
        pages[url] = (fm, body)
    return pages


def compare_language(lang, write):
    original, prefix = LANGS[lang] + 'dbms/', SITES[lang]
    filename = 'migration.csv' if lang == 'kr' else f'migration-{lang}.csv'
    output = DIRECTORY / filename
    print(f'[{lang}]')
    before = records('dbms', original, lang)
    after = records('dbms-v2', prefix, lang)
    edges = defaultdict(list)
    changes = Counter()
    for route, (fm, text) in after.items():
        if fm.get('type') != 'dbms-v2' or 'aliases' in fm:
            raise ValueError(f'{route}: check isolated page type and aliases')
        if 'original' in fm:
            edges[fm['original']].append(route)
        if fm.get('nextstep') and prefix + fm['nextstep'].strip('/') + '/' not in after:
            raise ValueError(f"{route}: unknown next step {fm['nextstep']}")
        changes.update(s for s in TAGS.findall(text) if 'version_status' in s)
    if edges.keys() != before.keys():
        raise ValueError(sorted(edges.keys() ^ before.keys()))
    result = io.StringIO(newline='')
    writer = csv.writer(result, lineterminator='\n')
    writer.writerow(HEADERS[lang])
    before_tags = Counter()
    for old, (meta, body) in before.items():
        primary = [url for url in edges[old] if not after[url][0].get('hiddenNav')]
        if len(primary) != 1:
            raise ValueError((old, primary))
        root = primary[0]
        # The former chapter table and guide to badges have their own reading paths.
        supplements = [url for url in edges[old] if url != root]
        if old == original:
            supplements += [prefix + 'reference/manual-map/', prefix + 'release-notes/']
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
    if write:
        output.parent.mkdir(exist_ok=True, parents=True)
        output.write_text(expected, encoding='utf-8-sig')
    elif not output.is_file() or output.read_text(encoding='utf-8-sig') != expected:
        sys.exit(f'Update {filename} after reviewing the route changes. Use --write.')


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--write', action='store_true', help='refresh all three migration CSVs')
    args = ap.parse_args()
    for language in LANGS:
        compare_language(language, args.write)
