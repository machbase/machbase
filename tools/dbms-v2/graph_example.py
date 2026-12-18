"""Check the v2 GraphRAG downloads offline, without running code from an archive.

Hashes and literal quotations establish traceability. The independent semantic review
still takes place in the example application's review workflow.
"""
from collections import Counter
import hashlib
import json
from pathlib import Path
import re
import zipfile

ROOT = Path(__file__).resolve().parents[2]
BASE = ROOT / 'static/assets/dbms-v2'
FOLDER = 'graph-rag-example/'
ARCHIVE = 'graph-rag-example.zip'


def verify(locale):
    path = BASE / locale / '9.0' / ARCHIVE
    with zipfile.ZipFile(path) as zipped:
        members = zipped.namelist()
        if len(members) != len(set(members)) or zipped.testzip():
            raise ValueError(f'Duplicate or corrupt archive entry in {path}')
        if any(not name.startswith(FOLDER) or '..' in Path(name).parts for name in members):
            raise ValueError(f'Unexpected path in {path}')
        files = {name.removeprefix(FOLDER): zipped.read(name) for name in members}
    for name, data in files.items():
        text = data.decode('utf-8')
        if locale != 'kr' and re.search('[가-힣]', text):
            raise ValueError(f'{locale}/{name} contains untranslated Korean')
        if name.endswith('.py'):
            compile(text, name, 'exec')
    if len(files) != 65 or len([x for x in files if x.endswith('.sql')]) != 9:
        raise ValueError(f'{locale} missing example files')
    expected_languages = ('en', 'kr') if locale == 'kr' else ('en', 'ja')
    manifest = {name.removeprefix('doc/'): hashlib.sha256(data).hexdigest()
                for name, data in files.items() if name.startswith('doc/')}
    locales = Counter(key.split('.')[-2] for key in manifest)
    if locales != Counter({l: 13 for l in expected_languages}):
        raise ValueError(f'{locale} unexpected source languages {locales}')

    assertions = json.loads(files['semantic_assertions.json'])
    gold = json.loads(files['gold.json'])
    if manifest != assertions['source_manifest'] or manifest != {
        item['path']: item['sha256'] for item in gold['source_manifest']
    }:
        raise ValueError(f'{locale} stale source manifest')
    lines = {k: files['doc/' + k].decode().splitlines(keepends=True) for k in manifest}

    def quotation(source, start, stop, quote):
        named = lines[source]
        if not (1 <= start <= stop <= len(named)):
            raise ValueError(f'{locale}/{source} invalid range {start}–{stop}')
        passage = ''.join(named[start-1:stop])
        if not quote or quote not in passage:
            raise ValueError(f'{locale}/{source} invalid quotation at {start}–{stop}')

    def assertion_quote(source, quote):
        start = source['line']
        quotation(source['path'], start, start + len(quote.splitlines()) - 1, quote)

    if len(assertions['assertions']) != 190 or len(gold['items']) != 60:
        raise ValueError(f'{locale} missing assertions or review questions')
    for record in assertions['assertions']:
        assertion_quote(record['source'], record['source_quote'])
        sources = [record['source']['path']]
        for item in record['corroborating']:
            assertion_quote(item, item['quote'])
            sources.append(item['path'])
        if sorted(name.split('.')[-2] for name in sources) != list(expected_languages):
            raise ValueError(f'{locale} missing parallel text for {sources}')
    for concept in json.loads(files['concept_vocabulary.json'])['concepts']:
        for ref in concept['expressions']:
            name = ref['source_path']
            if ref['source_sha256'] != manifest[name]:
                raise ValueError(f'{locale} stale vocabulary reference for {name}')
            quotation(name, ref['line_start'], ref['line_end'], ref['quote'])
    for question in gold['items']:
        if not question['sources']:
            raise ValueError(f"{locale} no evidence for {question['id']}")
        for ref in question['sources']:
            quotation(ref['source_path'], ref['line_start'], ref['line_end'], ref['quote'])
    evaluation = {r['id']: r['question'] for r in gold['items'] if r['split'] == 'eval'}
    for name in ('questions.json', 'questions-en.json'):
        questions = json.loads(files[name])['questions']
        if len(questions) != 40 or {r['id'] for r in questions} != evaluation.keys():
            raise ValueError(f'{locale} incomplete question list in {name}')
        if any(set(r) != {'id', 'question'} for r in questions):
            raise ValueError(f'{locale} unexpected answer data in {name}')
        if name == 'questions.json' and any(evaluation[r['id']] != r['question'] for r in questions):
            raise ValueError(f'{locale} questions and expected answers are out of sync')
    for regression in (b'TO_VECTOR(CAST(:embedding AS TEXT),1024)' in files['db.py'],
                       b"'-' in lines[i+1]" in files['semantic_corpus.py']):
        if not regression:
            raise ValueError(f'{locale} check handling of NULL vectors and final table rows')
    page = ROOT / 'content/dbms-v2/ai-search' / f'ollama.{locale}.md'
    if '/' + path.relative_to(ROOT / 'static').as_posix() not in page.read_text():
        raise ValueError(f'{locale} incorrect package link')
    count = sum(len(r['sources']) for r in gold['items'])
    print(f'{locale} {len(files)} files, {len(manifest)} source hashes, 190 paired assertions, '
          f'{len(evaluation)} evaluation questions, {count} citations')
    return manifest, [(r['subject'], r['predicate'], r['object']) for r in assertions['assertions']]


def main():
    original, relations = verify('kr')
    english, en_relations = verify('en')
    japanese, ja_relations = verify('ja')
    if english != japanese or relations != en_relations or relations != ja_relations:
        raise ValueError('Parallel corpora or relationship definitions have diverged')


if __name__ == '__main__':
    main()
