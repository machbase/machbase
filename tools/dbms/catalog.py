"""Check DBMS error tables in all three manuals and CSV files against a Machbase source tree."""
from __future__ import annotations

from argparse import ArgumentParser
import csv
from html import escape, unescape
import io
from pathlib import Path
import re
import sys


ROOT = Path(__file__).resolve().parents[2]
REF = ROOT / 'content/dbms/reference'
ASSETS = ROOT / 'static/assets/dbms'


def public_errors(source):
    folder = source / 'pm/src/msg'
    text = (folder / 'machbaseErrNLogMsg.msg').read_text(encoding='utf-8')
    text = re.sub(r'(?m)^\s*#.*$', '', text)
    pattern = (r'ERR_ID\s*=\s*(\d+);\s*KEY\s*=\s*(\w+);\s*'
               r'MSG_EN\s*=\s*"((?:[^"\\]|\\.)*)"\s*;')
    with (folder / 'machbaseSqlState.csv').open(encoding='utf-8') as f:
        states = {r['symbol']: r['sqlstate'] for r in csv.DictReader(f)}
    rows = {}
    for num, name, msg in re.findall(pattern, text):
        code = int(num)
        if code in rows:
            raise ValueError(f'duplicate error {code}')
        msg = msg.replace(r'\"', '"').replace(r'\\', '\\')
        rows[code] = (name, states.get(name, ''), msg)
    if not rows or len(rows) != len(re.findall(r'\bERR_ID\s*=\s*\d+;', text)):
        raise ValueError('check message catalog format')
    if states.keys() - {r[0] for r in rows.values()}:
        raise ValueError('unmatched SQLSTATE mapping')
    return dict(sorted(rows.items()))


def download(rows, include_message):
    result = io.StringIO(newline='')
    writer = csv.writer(result, lineterminator='\n')
    columns = ['error_id', 'symbol', 'sqlstate', 'message']
    n = 4 if include_message else 3
    writer.writerow(columns[:n])
    for num, values in rows.items():
        writer.writerow((num, *values)[:n])
    return result.getvalue()


LANGUAGES = {
    'kr': ('전체 오류 메시지', '| 오류 번호 | 기호 | 메시지 원문 |'),
    'en': ('Complete error messages', '| Error number | Symbol | Original message |'),
    'ja': ('全エラーメッセージ', '| エラー番号 | 記号 | メッセージ原文 |'),
}


def supplement(body, rows, language):
    title, header = LANGUAGES[language]
    prior = re.split(r'(?m)^## ' + re.escape(title) + r'(?: \{#[^}]+\})?$', body, maxsplit=1)[1]
    pattern = r'<code>ERR-(\d{5})</code>[^|\n]*\| (?:[^|\n]*→ )?<code>(\w+)</code> \| <code>(.+?)</code>'
    legacy = {int(num): (key, unescape(msg)) for num, key, msg in re.findall(pattern, prior)}
    removed = legacy.keys() - rows.keys()
    for num in removed:
        line = next(s for s in prior.splitlines() if f'ERR-{num:05d}<' in s)
        if 'dbms_version_status "unsupported"' not in line:
            raise ValueError(f'check historical version for ERR-{num:05d}')
    table = [header, '|---|---|---|']
    new = changed = 0
    for num, (key, state, msg) in rows.items():
        if legacy.get(num) == (key, msg):
            continue
        new += int(num not in legacy)
        changed += int(num in legacy)
        msg = (escape(msg, quote=False).replace('|', '&#124;')
               .replace('[', '&#91;').replace(']', '&#93;'))
        table.append(f'| <code>ERR-{num:05d}</code> | <code>{key}</code> | <code>{msg}</code> |')
    print(f'[{language}] 9.0 catalog {len(rows)}, supplemental {new}, different messages {changed}, '
          f'historical {len(removed)}')
    a, b = '<!-- dbms-current-errors -->', '<!-- /dbms-current-errors -->'
    if body.count(a) != 1 or body.count(b) != 1:
        raise ValueError('missing supplement delimiters')
    return body.split(a)[0] + a + '\n\n' + '\n'.join(table) + '\n\n' + b + body.split(b)[1]


def main():
    ap = ArgumentParser(description=__doc__)
    ap.add_argument('source', type=Path)
    ap.add_argument('--write', action='store_true', help='write CSVs and the current message supplement')
    args = ap.parse_args()
    rows = public_errors(args.source)
    outputs = {ROOT / 'static/dbms/machbase-sqlstate.csv': download(rows, False),
               ASSETS / 'machbase-errors.csv': download(rows, True)}
    for language in LANGUAGES:
        page = REF / f'error-codes.{language}.md'
        outputs[page] = supplement(page.read_text(encoding='utf-8'), rows, language)
    failed = False
    for path, expected in outputs.items():
        if args.write:
            path.write_text(expected, encoding='utf-8')
        elif not path.exists() or path.read_text(encoding='utf-8') != expected:
            print(f'out of date: {path.relative_to(ROOT)}', file=sys.stderr)
            failed = True
    for language in LANGUAGES:
        text = (REF / f'sqlstate.{language}.md').read_text(encoding='utf-8')
        table = re.findall(r'^\| (?:\[)?\x60ERR-(\d{5})\x60(?:\]\([^)]+\))? \| \x60(\w+)\x60 \| (.*?) \|$', text, re.M)
        parsed = {int(n): (symbol, state.strip(chr(96)).replace('—', '')) for n, symbol, state in table}
        expected = {k: row[:2] for k, row in rows.items()}
        if len(table) != len(parsed) or parsed != expected:
            print(language, 'review SQLSTATE table', sorted(parsed.items() ^ expected.items())[:12], file=sys.stderr)
            failed = True
    return int(failed)


if __name__ == '__main__':
    sys.exit(main())
