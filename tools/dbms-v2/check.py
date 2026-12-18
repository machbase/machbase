"""Audit the published DBMS v2 site. Run after a clean, full Hugo build.

This script uses the standard library, does not edit files or contact servers.
Use --preview for a reduced build without other languages or sections.
"""
import argparse
from collections import Counter, defaultdict
from html.parser import HTMLParser
from pathlib import Path
import re
import json
import sys
from urllib.parse import urlsplit, urljoin, unquote

ROOT = Path(__file__).resolve().parents[2]
PREFIX = '/kr/dbms-v2/'
ORIGINAL = '/kr/dbms/'


class Probe(HTMLParser):
    def __init__(self, text):
        super().__init__()
        self.ids = set()
        self.links = []
        self.missing_alt = []
        self.targets = []
        self.main = False
        self.rails = set()
        self.labs = set()
        self.tags = Counter()
        self.dups = set()
        self.feed(text)
        self.close()

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        self.tags[tag] += 1
        if tag == 'main':
            self.main = True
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
                self.links.append(a[key])
                if self.main and tag == 'a' and 'compare' not in a.get('class', ''):
                    self.targets.append(a[key])

    def handle_endtag(self, tag):
        if tag == 'main':
            self.main = False


def public_name(p, root, prefix):
    path = p.relative_to(root).as_posix().removesuffix('.kr.md')
    if path == '_index':
        return prefix
    return prefix + path.removesuffix('/_index').removesuffix('/index') + '/'


def check(root, preview=False):
    errors = []
    warnings = []
    audit = {}
    source = ROOT / 'content/dbms'
    target = ROOT / 'content/dbms-v2'
    originals = {public_name(f, source, ORIGINAL) for f in source.rglob('*.kr.md')}
    mapped = defaultdict(list)
    for f in target.rglob('*.kr.md'):
        url = public_name(f, target, PREFIX)
        page = root / url.lstrip('/') / 'index.html'
        parts = f.read_text().split('---', 2)
        if len(parts) != 3 or not all(re.search('^'+k+':',parts[1],re.M) for k in ('title','weight','toc')):
            errors.append((url,'front matter'))
            continue
        fm, raw = parts[1:]
        origin = re.search(r'^original: (\S+)', fm, re.M)
        if origin:
            mapped[origin[1]].append(url)
        if 'aliases:' in fm:
            errors.append((url, 'avoid taking over published aliases'))
        if not raw.strip():
            errors.append((url, 'no content'))
        if not page.is_file():
            errors.append((url, 'missing page'))
            continue
        text = page.read_text()
        for marker in ('ZgotmplZ','HAHAHUGOSHORTCODE','<no value>','&lt;no value&gt;'):
            if marker in text:
                errors.append((url,marker))
        if url in audit:
            errors.append((url,'colliding path'))
        audit[url] = Probe(text)
    for s in sorted(originals - set(mapped)):
        errors.append((s,'unmapped original'))
    for s in sorted(set(mapped) - originals):
        errors.append((s,'invalid source'))
    rails, labs = set(), set()
    seen = set()
    asset_count = 0
    files = {}
    for url, doc in audit.items():
        if doc.tags['main'] != 1 or doc.tags['h1'] != 1:
            errors.append((url, 'expected one main and one h1',doc.tags['h1']))
        if doc.dups:
            warnings.append((url, 'duplicate id', sorted(doc.dups)[:6]))
        for src in doc.missing_alt:
            errors.append((url, 'missing alt', src))
        for link in doc.links:
            u = urlsplit(urljoin(url,link))
            if u.netloc and u.netloc!='docs.machbase.com' or u.scheme not in ('','https','http'):
                continue
            p=unquote(u.path)
            if p.startswith(ORIGINAL) and link in doc.targets and not (link.endswith('/') and link in mapped and url in mapped[link]):
                warnings.append((url,'cross-manual reader link',link))
            if preview and not p.startswith((PREFIX,'/assets/','/images/','/dbms-v2/')):
                continue
            if p in audit:
                fragment=unquote(u.fragment)
                if fragment and fragment not in audit[p].ids:
                    errors.append((url,'fragment',link))
            else:
                if p not in files:
                    physical=root/p.lstrip('/')
                    files[p]=physical.is_file() or (physical/'index.html').is_file()
                if not files[p]:
                    errors.append((url,'path',link))
                if p.startswith('/assets/'):
                    asset_count+=1
            seen.add(link)
        rails |= doc.rails
        labs |= doc.labs
    expected=set(json.loads((ROOT/'data/dbms-v2/grammar.json').read_text()))
    if expected != rails:
        errors.append(('diagrams',sorted(expected-rails),sorted(rails-expected)))
    search=json.loads((root/PREFIX.lstrip('/')/'search.json').read_text())
    if {row['url'] for row in search} != set(audit):
        errors.append(('search index',len(search),len(audit)))
    if not preview:
        for file in ('llms.txt','llms-full.txt','llms-chunks.json'):
            text=(root/'kr'/file).read_text()
            if PREFIX in text:
                errors.append((file,'v2 in production LLM file'))
        if PREFIX not in (root/'kr/dbms/index.html').read_text():
            errors.append(('Korean menu', 'v2 missing'))
        for f in ['dbms/index.html','ja/dbms/index.html']:
            if '/dbms-v2/' in (root/f).read_text():
                errors.append((f,'review menu in another language'))
    return {'counts':{'original':len(originals),'mapped':len(set(mapped)&originals),'pages':len(audit),
                      'links':len(seen),'asset_references':asset_count,'rails':len(rails),'labs':len(labs)},
            'issues':errors,'warnings':warnings}


if __name__=="__main__":
    ap=argparse.ArgumentParser()
    ap.add_argument("public", type=Path)
    ap.add_argument("--preview", action="store_true")
    ap.add_argument("--json",action="store_true")
    args=ap.parse_args()
    report=check(args.public,args.preview)
    if args.json:
        print(json.dumps(report,indent=2,ensure_ascii=False))
    else:
        print(report['counts'])
        for group in ('issues','warnings'):
            print(group, len(report[group]))
            for issue in report[group][:30]:
                print(*issue)
    sys.exit(int(bool(report['issues'])))
