"""Compare clean Hugo outputs with and without the Korean review site."""
from collections import Counter
from pathlib import Path
import argparse
import json
import re
import xml.etree.ElementTree as ET


def site_urls(path):
    return {el.text for el in ET.parse(path).getroot().iter() if el.tag.endswith('}loc')}


def warnings(file):
    # The two builds may have different checkout paths or log ordering.
    return Counter(re.sub(r', source ".+"$', '', line) for line in file.read_text().splitlines()
                   if line.startswith('WARN'))


def same_source(first, second, relative):
    if not (second / relative).is_file() or (first / relative).read_bytes() != (second / relative).read_bytes():
        raise SystemExit(f'Published source differs: {relative}')


def compare(original, review):
    for lang, folder in [('kr', 'kr'), ('en', ''), ('ja', 'ja')]:
        path = Path(folder) / 'dbms'
        previous = sorted(p.relative_to(original) for p in (original / path).rglob('*.md'))
        after = sorted(p.relative_to(review) for p in (review / path).rglob('*.md'))
        if not previous or previous != after:
            raise SystemExit(f'{lang} source paths changed')
        for doc in previous:
            same_source(original, review, doc)
        for name in ('llms.txt', 'llms-full.txt', 'llms-chunks.json'):
            same_source(original, review, Path(folder) / name)
        sitemap = Path(folder) / 'sitemap.xml'
        if site_urls(original / sitemap) != site_urls(review / sitemap):
            raise SystemExit(f'{lang} sitemap entries changed')
        file = f'{lang}.search-data.json'
        a, b = (json.loads((root / file).read_text()) for root in (original, review))
        if set(a) != set(b):
            raise SystemExit(f'{lang} production search route list changed')
        manual = [url for url in a if url.startswith('/' + path.as_posix() + '/')]
        if not manual or any(a[url] != b[url] for url in manual):
            raise SystemExit(f'{lang} original manual search content changed')
        print(f'{lang}: {len(previous)} original Markdown pages, {len(manual)} original search entries, '
              'sitemap paths and three LLM files unchanged')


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

