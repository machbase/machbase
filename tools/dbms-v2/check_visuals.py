"""Rebuild/check visual examples with the TS13 practice data on a scratch DB.
Usage: export V2_DB_PASSWORD (SYS on a disposable localhost instance);
python3 tools/dbms-v2/check_visuals.py --port PORT --scratch [--write]
"""
import argparse
import json
import os
import re
import sys
import time
from contextlib import closing
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TS = ROOT / "static/assets/dbms-9.0/time-series-sql"
OUT = ROOT / "data/dbms-v2/series.json"
sys.path.insert(0, str(TS))
from verify_samples import split_sql  # noqa: E402


def verify(connection):
    def query(sql):
        with closing(connection.cursor(dictionary=False)) as cursor:
            cursor.execute(sql.rstrip(";"))
            if not cursor.description:
                return []
            return [list(row) for row in cursor.fetchall()]

    data = json.loads((TS / "fixtures.json").read_text())
    base = data["base_ns"]
    samples = {k: data[k] for k in ("events", "motors", "signal")}
    names = set(data["expected_counts"])
    existing = {s[0] for s in query("SELECT NAME FROM M$SYS_TABLES")}
    if names & existing:
        raise RuntimeError("기존 실습 테이블을 발견했습니다. 전용 DB를 사용하세요.")
    made = []
    try:
        for sql in split_sql((TS / "setup.sql").read_text()):
            query(sql)
            m = re.match(r'CREATE (?:TAG|LOG|TRANSACTION) TABLE (\w+)', sql, re.I)
            if m:
                made.append(m[1])
        for name, count in data["expected_counts"].items():
            until = time.monotonic() + 20
            while query("SELECT COUNT(*) FROM " + name)[0][0] != count:
                if time.monotonic() > until:
                    raise AssertionError(name)
                time.sleep(.1)
        samples["motorValues"] = [r[0] for r in query("SELECT VALUE FROM TS13_MOTOR ORDER BY TIME")]
        assert samples["motorValues"] == [v * v for v in data["motors"]]
        joins = {}
        for key in ["asof", "lt", "nearest", "interpolate", "window", "horizon", "splice"]:
            sql = (TS / "joins" / key / "01.sql").read_text().strip()
            joins[key] = {"sql": sql, "rows": query(sql)}
        assert joins["asof"]["rows"][1][-1] == 324
        assert joins["lt"]["rows"][0][-1] == 64
        assert joins["nearest"]["rows"][1][-1] == 484
        assert joins["interpolate"]["rows"][1][-1] == 444
        assert len(joins["splice"]["rows"]) == 22
        samples["joins"] = joins
        gaps = {}
        for seconds in [1, 2, 3, 4, 5, 10, 120]:
            sql = joins["interpolate"]["sql"].replace("MAX GAP 120s", f"MAX GAP {seconds}s")
            assert f"MAX GAP {seconds}s" in sql
            gaps[seconds] = [r[-1] for r in query(sql)]
        assert gaps[3][1] is None and gaps[4][1] == 444
        samples["gaps"] = gaps
        selected = {}
        for method in ["lttb", "minmax", "m4", "uniform", "cadence", "sdt"]:
            count = range(1 if method == "cadence" else 2, 9)
            if method == 'sdt':
                count = range(6)
            samples_for_method = []
            for n in count:
                args = str(n) if method in ("uniform", "cadence") else f"V,{n}"
                sql = (f"SELECT ID, V, TIME FROM TS13_SUB TIMESTAMP(TIME)\n"
                       f"SUBSAMPLE {method}({args}) ORDER BY TIME;")
                rows = query(sql)
                assert all(samples["signal"][idx] == val for idx, val, _ in rows)
                samples_for_method.append({"n": n, "ids": [r[0] for r in rows]})
            selected[method] = samples_for_method
        assert selected["lttb"][0] == {"n": 2, "ids": [0, 7]}
        assert selected["cadence"][0] == {"n": 1, "ids": list(range(8))}
        samples["selected"] = selected
        windows = {}
        for n in (1, 2, 3, 4, 7):
            sql = (f"SELECT ID, SUM(V) OVER (ORDER BY TIME, ID ROWS BETWEEN {n} PRECEDING AND CURRENT ROW) AS S "
                   "FROM TS13_SUB ORDER BY ID")
            values = [r[1] for r in query(sql)]
            assert values == [sum(samples["signal"][max(0,i-n):i+1]) for i in range(8)]
            windows[n] = values
        samples["windows"] = windows
        intervals = {}
        for n in [1, 2, 5, 10]:
            sql = f"""SELECT CAST((TO_TIMESTAMP(B)-{base})/1000000000 AS LONG), CNT, AVG_V
FROM (SELECT TIME AS B, COUNT(*) AS CNT, AVG(VALUE) AS AVG_V
FROM TS13_MOTOR WHERE NAME='edu27_main'
SAMPLE BY {n}s ALIGN TO CALENDAR TIME ZONE 'UTC') Q ORDER BY B"""
            rows = query(sql)
            assert sum(r[1] for r in rows) == len(data["motors"])
            intervals[n] = rows
        samples["intervals"] = intervals
        print("서버", query("SELECT BINARY_SIGNATURE FROM V$VERSION")[0][0])
        print("입력", len(data["motors"]), "실측,", len(data["events"]), "이벤트")
        print("시각화", len(joins), "조인,", len(gaps), "허용 간격,", sum(map(len, selected.values())), "표본 설정,",
              len(windows), "프레임,", len(intervals), "시간 간격")
        return json.dumps(samples, ensure_ascii=False, indent=2) + "\n"
    finally:
        for table in reversed(made):
            query("DROP TABLE " + table)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", required=True, type=int)
    parser.add_argument("--scratch", action="store_true", required=True,
                        help="Use a dedicated local Standard database with no TS13 tables")
    parser.add_argument("--write", action="store_true")
    args = parser.parse_args()
    from machbaseAPI import connect
    with closing(connect(host="127.0.0.1", port=args.port, user="SYS",
                         password=os.environ["V2_DB_PASSWORD"])) as db:
        text = verify(db)
    if args.write:
        OUT.write_text(text)
    elif OUT.read_text() != text:
        raise SystemExit("그래프 원본과 엔진 결과가 다릅니다.")
