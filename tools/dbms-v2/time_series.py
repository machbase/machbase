"""Compare the three time-series exercise downloads with the examples in the manual.

Without --results, check the published JSON fixtures. Pass a directory of
sql-kr.json, sql-en.json and sql-ja.json from verify_samples.py to include an
independent database run. The report files stay outside the manual.
"""
from argparse import ArgumentParser
from collections import Counter
from decimal import Decimal, InvalidOperation
import json
import math
from pathlib import Path
import re
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[2]
CONTENT = ROOT / 'content/dbms-v2/query'
ASSETS = ROOT / 'static/assets/dbms-v2'
SQL = re.compile(r'(?ms)^\x60{3}sql\n(.*?)^\x60{3}')
TABLE = re.compile(r'(?m)(?:^\|.*?\|[ \t]*$\n?)+')
NO_ERROR_NUMBER = re.compile(r'^\d+\s+-\s+')


def without_execution_time(provenance):
    details = json.loads(provenance)
    del details['query']['now_ns']
    return details


def comparable(row, topic):
    if topic != 'provenance':
        return row
    return [*row[:-1], without_execution_time(row[-1])]


def check_run(case, snapshot, observed):
    name = case['file']
    if observed['file'] != name or observed['status'] != snapshot['status']:
        raise ValueError(f'{name} unexpected outcome')
    if snapshot['status'] == 'EXPECTED_ERROR':
        # Some SDKs return the diagnostic with a separate error number.
        if NO_ERROR_NUMBER.sub('', observed['error']) != NO_ERROR_NUMBER.sub('', snapshot['error']):
            raise ValueError(f'{name} unexpected diagnostic')
        return
    if observed['columns'] != snapshot['columns']:
        raise ValueError(f'{name} result columns changed')
    for row, expected in zip(observed['rows'], snapshot['rows'], strict=True):
        if comparable(row, case['topic']) != comparable(expected, case['topic']):
            raise ValueError(f'{name} result differs from the full JSON')


def same_value(text, value):
    if value is None:
        return text == 'NULL'
    if str(value) == text:
        return True
    try:
        if isinstance(value, float):
            return math.isclose(float(text), value, rel_tol=1e-5, abs_tol=1e-8)
        if isinstance(value, list):
            return json.loads(text) == value
        return Decimal(text) == Decimal(str(value))
    except (ValueError, InvalidOperation):
        return False


def check_preview(body, result, topic):
    if not result.get('rows'):
        return 0
    table = TABLE.search(body)
    if table is None:
        raise ValueError(f"missing result table for {result['file']}")
    preview = table[0].strip().splitlines()[2:]
    checked = 0
    for line, row in zip(preview, result['rows'][:8], strict=True):
        fields = [s.strip().strip(chr(96)) for s in line.strip('|').split('|')]
        for col, (text, value) in enumerate(zip(fields, row, strict=True)):
            if topic == 'provenance' and col == 2:
                # The printed table links to the full provenance JSON instead of repeating it.
                if 'JSON' not in text or not without_execution_time(value)['sources']:
                    raise ValueError(f"missing evidence in {result['file']}")
            elif not same_value(text, value):
                raise ValueError(f"{result['file']} shows {text!r} but returned {value!r}")
            checked += 1
    return checked


def verify(lang, results):
    report = None
    if results:
        report = json.loads((results / f'sql-{lang}.json').read_text(encoding='utf-8'))
        if report['setup_error'] or len(report['prepared_checks']) != 12 or len(report['results']) != 214:
            raise ValueError(f'{lang} missing a complete run')
    locations = ASSETS / lang / '9.0/time-series-sql'
    statuses, cells = Counter(), 0
    with ZipFile(locations / 'samples.zip') as archive:
        cases = json.loads(archive.read('examples.json'))
        for idx, case in enumerate(cases):
            topic = case['topic'].replace('advanced/sampling', 'sampling-advanced')
            sql_name = case['file']
            number = int(Path(sql_name).stem)
            page = (CONTENT / f'{topic}.{lang}.md').read_text(encoding='utf-8')
            title = re.search(r'^## \d+\. (.*?) \{#example-' + str(number) + r'\}', page, re.M)
            if not title:
                raise ValueError(f'{lang}/{topic} missing example {number}')
            section = page[title.end():].split('\n## ', 1)[0]
            sql = SQL.search(section)
            if not sql or sql_name not in section or not (
                    sql[1].strip() == archive.read(sql_name).decode().strip() == case['sql'].strip()):
                raise ValueError(f'{lang}/{sql_name} SQL differs from the download')
            json_name = sql_name.removesuffix('.sql') + '.json'
            snapshot = json.loads(archive.read(json_name))
            if snapshot['title'] != case['title'] or json_name not in section:
                raise ValueError(f'{lang}/{json_name} missing or mislabeled result')
            if lang != 'kr' and title[1].replace(chr(96), '').replace('**', '') != case['title']:
                raise ValueError(f'{lang}/{json_name} heading differs from result title')
            if report:
                check_run(case, snapshot, report['results'][idx])
            cells += check_preview(section[sql.end():], snapshot, topic)
            statuses[snapshot['status']] += 1
    if statuses != {'PASS': 163, 'EXPECTED_ERROR': 51}:
        raise ValueError(f'{lang} incomplete exercise set {statuses}')
    print(f'{lang} {len(cases)} SQL examples and {cells} result cells checked')


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--results', type=Path)
    args = parser.parse_args()
    for locale in ['kr', 'en', 'ja']:
        verify(locale, args.results)
