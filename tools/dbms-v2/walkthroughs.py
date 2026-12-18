"""Replay the local, self-contained v2 walkthroughs in a disposable Machbase Standard DB."""
from __future__ import annotations

import argparse
from contextlib import closing
from math import isclose
import os
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[2]
ASSETS = ROOT / 'static/assets/dbms-v2'
sys.path.insert(0, str(ROOT / 'static/assets/dbms-9.0/time-series-sql'))
from verify_samples import split_sql  # noqa: E402


def check(actual, expected):
    if actual != expected:
        raise AssertionError(f'actual {actual!r}, expected {expected!r}')


FIXTURES = {
    'kr': ('service started', '베어링', '모터 진동과 베어링 점검 이력'),
    'en': ('service started', 'Bearing', 'Motor vibration and bearing inspection history'),
    'ja': ('サービスを開始しました', 'ベアリング', 'モーターの振動とベアリングの点検履歴'),
}


def verify(db, lang='kr'):
    first_log, part, note = FIXTURES[lang]
    print(f'[{lang}]')
    created = []
    total = 0

    def query(text):
        nonlocal total
        with closing(db.cursor(dictionary=False)) as cursor:
            cursor.execute(text.strip().rstrip(';'))
            total += 1
            return cursor.fetchall() if cursor.description else []

    def asset(name):
        relative = name + '.sql'
        path = ASSETS / lang / relative
        if not path.is_file():
            if lang != 'kr' and name in ('start/first-log', 'start/press-setup'):
                raise FileNotFoundError(path)
            path = ASSETS / relative
        return split_sql(path.read_text(encoding='utf-8'))

    def run(name):
        result = []
        for stmt in asset(name):
            # Register only successful CREATEs. Never run DDL from a cleanup file blindly.
            new = re.match(r'CREATE\s+(?:(?:LOG|TAG|LOOKUP|TRANSACTION)\s+)?'
                           r'(TABLE|ROLLUP)\s+([A-Z0-9_]+)\b', stmt, re.I)
            if re.match(r'^(?:DROP|TRUNCATE|DELETE|COPY)\b', stmt, re.I):
                raise ValueError(f'Unexpected statement in {name}')
            records = query(stmt)
            if new:
                created.append(new.groups())
            if records:
                result.append(records)
        return result

    def recipe(name):
        result = run('cookbook/' + name)
        check(len(result), 1)
        return result[0]

    query("ALTER SESSION SET TIMEZONE = 'Asia/Seoul'")
    # The database may contain the engine's own catalog objects.
    used = query("SELECT NAME FROM M$SYS_TABLES WHERE NAME LIKE 'ED9_%' "
                 "OR NAME LIKE 'V2_%' OR NAME LIKE 'EDGE_%' OR NAME LIKE 'BIM_%' "
                 "OR NAME = 'DBMS_GS_QUICK'")
    if used:
        raise RuntimeError('Use a separate scratch DB with no matching practice tables.')
    try:
        initial = run('start/first-log')
        check([r[-1] for r in initial[0]], [first_log])
        sensor = run('start/first-sensor')
        check([r[-1] for r in sensor[0]], [31, 35, 34])
        latest, delta = run('start/first-query')
        check([(r[0], r[-1]) for r in latest], [('motor-A', 34), ('motor-B', 28)])
        check([r[-1] for r in delta], [None, 4, -1, None, 6])
        summary = query('SELECT name, COUNT(*), MIN(value), MAX(value) '
                        'FROM V2_TEMPS GROUP BY name ORDER BY name')
        check(summary, [('motor-A', 3, 31, 35), ('motor-B', 2, 22, 28)])
        print('First event, measurements and sensor summary OK')

        run('start/press-setup')
        visible, history, last_job, candidates = run('start/press-inspect')
        check(visible[0][-2:], (72, 1.8))
        check(history[0][-2:], (79, 2.9))
        check(last_job[0][0:5], ('PRESS-07', 'MX7', 'LINE-A', 21, part))
        check([r[0] for r in candidates], [301, 302])
        check(candidates[0][2], note)
        check(isclose(candidates[0][-1], 0.0298575, abs_tol=1e-6), True)
        for tick, temp in [('00', 72), ('02', 72), ('03', 79)]:
            stmt = asset('start/press-inspect')[0]
            selection = query(stmt.replace('10:00:00', '10:00:' + tick))
            check(selection[0][-2], temp)
        print('PRESS-07 late arrival, parts and document filter OK')

        run('cookbook/motors-setup')
        check([r[-1] for r in recipe('latest')], [36, 85])
        check([r[-1] for r in recipe('temperature-delta')], [None, 2, 9, None, 5])
        check([r[-1] for r in recipe('spike')], [5, 9])
        check([r[-1] for r in recipe('averages')], [25, 26, 31.5])
        run('cookbook/energy-setup')
        check(recipe('power-peak')[0][-1], 16)
        check(isclose(recipe('energy-total')[-1][-1], 52 / 60, abs_tol=1e-6), True)
        check([row[-2:] for row in recipe('energy-rollup')], [(2, 13), (2, 13)])
        run('cookbook/building-setup')
        check(recipe('building'), [(2, 11)])
        print('Motor, power, rollup and distinct meter examples OK')
    finally:
        failed = []
        for object_type, name in reversed(created):
            try:
                query(f'DROP {object_type} {name}')
            except Exception as exc:
                failed.append((name, str(exc)))
        if failed:
            raise RuntimeError(f'Scratch cleanup: {failed}')
    print(f'{total} statements including checks and cleanup')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--scratch', action='store_true', required=True,
                        help='use only a dedicated, disposable local test database')
    parser.add_argument('--port', type=int, required=True)
    parser.add_argument('--lang', choices=[*FIXTURES, 'all'], default='kr')
    args = parser.parse_args()
    from machbaseAPI import connect
    with closing(connect(host='127.0.0.1', port=args.port, user='SYS',
                         password=os.environ['V2_DB_PASSWORD'])) as db:
        for lang in (FIXTURES if args.lang == 'all' else [args.lang]):
            verify(db, lang)


if __name__ == '__main__':
    main()
