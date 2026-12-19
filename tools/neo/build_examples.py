"""Build or verify the six offline Neo/DBMS exercises (standard library only)."""

import argparse
import csv
import itertools
import json
import re
from io import BytesIO, StringIO
from pathlib import Path
from uuid import NAMESPACE_URL, uuid5
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[2]
DEST = ROOT / "static/assets/examples"
SECTORS = json.loads((ROOT / "data/sectors.json").read_text())
LANGS = {"kr": "/kr/", "en": "/", "ja": "/ja/"}

# Supplemental records share the measurement clock. Offsets are in milliseconds.
RELATED = {
    "manufacturing": ("RT_STOP", ["STATE"], [[3500, 1, "STOP"], [7500, 2, "RUN"]]),
    "finance": (
        "RT_QUOTE",
        ["ASK_PX", "SEQ"],
        [
            [6000, 99, 101, 1],
            [16000, 101, 102, 2],
            [16000, 102, 103, 3],
            [62000, 102, 104, 4],
            [75000, 106, 108, 5],
            [91000, 100, 102, 6],
            [108000, 103, 105, 7],
            [119000, 103, 104, 8],
            [139000, 98, 100, 9],
            [153000, 99, 101, 10],
            [174000, 102, 104, 11],
        ],
    ),
    "it": ("RT_ERROR", ["MESSAGE"], [[3500, 503, "busy"], [4200, 504, "timeout"]]),
    "robotics": (
        "RT_FORCE",
        [],
        [
            [ms, force]
            for ms, force in zip(range(0, 8000, 500), [3, 3, 4, 4, 6, 5, 4, 3, 3, 3, 4, 4, 11, 9, 5, 4])
        ],
    ),
}

ANALYSIS = {
    "manufacturing": """SELECT s.STATE, TO_TIMESTAMP(s.TIME) AS EVENT_NS,
       TO_TIMESTAMP(p.TIME) AS SAMPLE_NS, p.VALUE AS MM_S, p.AMPS, p.TEMP_C
FROM RT_STOP s ASOF JOIN RT_PUMP p
ON s.NAME = p.NAME TOLERANCE 1s
ORDER BY s.TIME;""",
    "finance": """SELECT BAR_TIME,
       MAX(CASE WHEN RN_OPEN = 1 THEN VALUE END) AS OPEN_PX,
       MAX(VALUE) AS HIGH_PX, MIN(VALUE) AS LOW_PX,
       MAX(CASE WHEN RN_CLOSE = 1 THEN VALUE END) AS CLOSE_PX,
       SUM(QTY) AS VOL,
       CASE WHEN SUM(QTY) > 0 THEN SUM(VALUE * QTY) / SUM(QTY) END AS VWAP
FROM (
    SELECT BAR_TIME, VALUE, QTY,
           ROW_NUMBER() OVER (PARTITION BY BAR_TIME ORDER BY TIME, SEQ) AS RN_OPEN,
           ROW_NUMBER() OVER (PARTITION BY BAR_TIME ORDER BY TIME DESC, SEQ DESC) AS RN_CLOSE
    FROM (
        SELECT TIME, DATE_TRUNC('minute', TIME) AS BAR_TIME, VALUE, QTY, SEQ
        FROM RT_TRADE WHERE NAME = 'DEMO_A'
    )
)
GROUP BY BAR_TIME ORDER BY BAR_TIME;""",
    "it": """SELECT e.MESSAGE, e.VALUE AS CODE, h.VALUE AS CPU_PCT,
       h.MEM_PCT, h.DISK_PCT, h.RX_MB, h.LATENCY_MS
FROM RT_ERROR e ASOF JOIN RT_HOST h
ON e.NAME = h.NAME TOLERANCE 1s
ORDER BY e.TIME;""",
    "energy": """SELECT TIME, VALUE AS KW, VALUE / 60.0 AS KWH, TOTAL_KWH,
       (TO_TIMESTAMP(TIME) - TO_TIMESTAMP(PREV_TIME)) / 1000000000 AS GAP_S,
       CASE WHEN TOTAL_KWH < PREV_TOTAL THEN 1 ELSE 0 END AS RESET_FLAG
FROM (
    SELECT TIME, VALUE, TOTAL_KWH,
           LAG(TIME) OVER (ORDER BY TIME) AS PREV_TIME,
           LAG(TOTAL_KWH) OVER (ORDER BY TIME) AS PREV_TOTAL
    FROM RT_POWER WHERE NAME = 'METER_01'
)
ORDER BY TIME;""",
    "mobility": """SELECT SUM(DT) AS TOTAL_S,
       SUM(CASE WHEN VALUE = 0 THEN DT ELSE 0 END) AS STOP_S,
       SUM(CASE WHEN VALUE > 0 THEN DT ELSE 0 END) AS MOVE_S,
       MAX(ODO_M) - MIN(ODO_M) AS DIST_M,
       (MAX(ODO_M) - MIN(ODO_M)) * 3.6 / SUM(DT) AS AVG_KMH
FROM (
    SELECT VALUE, ODO_M,
           (TO_TIMESTAMP(T2) - TO_TIMESTAMP(TIME)) / 1000000000 AS DT
    FROM (
        SELECT TIME, VALUE, ODO_M, LEAD(TIME) OVER (ORDER BY TIME) AS T2
        FROM RT_TRIP WHERE NAME = 'VAN_01'
    )
);""",
    "robotics": """SELECT a.CYCLE_ID, a.STEP_ID, a.VALUE AS J1, a.J2, a.TORQUE_NM,
       f.VALUE AS FORCE_N, TO_TIMESTAMP(f.TIME) AS FORCE_NS
FROM RT_ARM a ASOF JOIN RT_FORCE f
ON a.NAME = f.NAME TOLERANCE 500ms
ORDER BY a.TIME;""",
}

DETAIL = {
    "manufacturing": """SELECT TIME, VALUE, VALUE - PREV AS DELTA
FROM (
    SELECT TIME, VALUE, LAG(VALUE) OVER (ORDER BY TIME) AS PREV
    FROM RT_PUMP WHERE NAME = 'PUMP_07'
) ORDER BY TIME;
SELECT DATE_TRUNC('second', TIME, 4) AS BUCKET,
       COUNT(*) AS N, AVG(VALUE) AS MEAN_V, MAX(VALUE) AS PEAK
FROM RT_PUMP WHERE NAME = 'PUMP_07'
GROUP BY BUCKET ORDER BY BUCKET;""",
    "finance": """SELECT t.SEQ, t.VALUE AS PRICE, q.SEQ AS QUOTE_SEQ,
       q.VALUE AS BID_PX, q.ASK_PX, q.ASK_PX - q.VALUE AS SPREAD
FROM RT_TRADE t ASOF JOIN RT_QUOTE q
ON t.NAME = q.NAME TOLERANCE 10s TIE LAST BY q.SEQ
WHERE t.NAME = 'DEMO_A' ORDER BY t.SEQ;

SELECT SEQ, VALUE, MA3,
       100.0 * (VALUE - PREV) / PREV AS RETURN_PCT, SIGMA3
FROM (
    SELECT SEQ, VALUE, LAG(VALUE) OVER (ORDER BY TIME, SEQ) AS PREV,
           AVG(VALUE) OVER (ORDER BY TIME, SEQ ROWS BETWEEN 2 PRECEDING AND CURRENT ROW) AS MA3,
           STDDEV_POP(VALUE) OVER (ORDER BY TIME, SEQ ROWS BETWEEN 2 PRECEDING AND CURRENT ROW) AS SIGMA3
    FROM RT_TRADE WHERE NAME = 'DEMO_A'
) ORDER BY SEQ;

SELECT CASE WHEN SUM(QTY) > 0 THEN SUM(VALUE * QTY) / SUM(QTY) END AS VWAP
FROM (SELECT 100.0 AS VALUE, 0 AS QTY);""",
    "it": """SELECT NAME, MAX(TIME) AS LAST_TS, LAST(TIME, VALUE) AS LAST_CPU,
       MAX(VALUE) AS MAX_CPU, COUNT(MEM_PCT) AS MEM_N, AVG(LATENCY_MS) AS MEAN_MS,
       MAX(LATENCY_MS) AS MAX_MS,
       100.0 * SUM(CASE WHEN HTTP_CODE >= 500 THEN 1 ELSE 0 END) / COUNT(*) AS ERROR_PCT
FROM RT_HOST GROUP BY NAME ORDER BY NAME;

SELECT CASE WHEN LATENCY_MS < 100 THEN 1 WHEN LATENCY_MS < 500 THEN 2 ELSE 3 END AS BAND,
       COUNT(*) AS N FROM RT_HOST WHERE NAME = 'API_01'
GROUP BY BAND ORDER BY BAND;""",
    "energy": """SELECT DATE_TRUNC('hour', TIME) AS HOUR_AT,
       SUM(VALUE) / 60.0 AS KWH, MAX(VALUE) AS PEAK_KW
FROM RT_POWER WHERE NAME = 'METER_01'
GROUP BY HOUR_AT ORDER BY HOUR_AT;

SELECT DATE_TRUNC('day', TIME) AS DAY_AT, SUM(VALUE) / 60.0 AS KWH,
       COUNT(*) AS OBSERVED_MINUTES
FROM RT_POWER WHERE NAME = 'METER_01'
GROUP BY DAY_AT ORDER BY DAY_AT;

SELECT TIME, VALUE FROM RT_POWER WHERE NAME = 'METER_01'
ORDER BY VALUE DESC, TIME LIMIT 1;""",
    "mobility": """SELECT TIME, LAT, LON, VALUE AS KMH,
       CASE WHEN ACCEL >= 3 THEN 1 ELSE 0 END AS FAST_START,
       CASE WHEN ACCEL <= -3 THEN 1 ELSE 0 END AS HARD_BRAKE,
       CASE WHEN ABS(YAW_RATE) >= 25 THEN 1 ELSE 0 END AS SHARP_TURN
FROM RT_TRIP WHERE NAME = 'VAN_01'
  AND (ABS(ACCEL) >= 3 OR ABS(YAW_RATE) >= 25) ORDER BY TIME;""",
    "robotics": """SELECT STEP_ID, MAX(CASE WHEN CYCLE_ID = 1 THEN VALUE END) AS BASE_J1,
       MAX(CASE WHEN CYCLE_ID = 2 THEN VALUE END) AS TEST_J1,
       MAX(CASE WHEN CYCLE_ID = 2 THEN TORQUE_NM END) AS TEST_NM
FROM RT_ARM WHERE NAME = 'ARM_01'
GROUP BY STEP_ID ORDER BY STEP_ID;

SELECT TS, ANGLES[0] AS J1, ANGLES[1] AS J2
FROM RT_POSE ORDER BY TS;""",
}


def stamp(track, offset):
    return track["start"] + offset


def ddl(table, fields):
    def col_type(k):
        if k in ("STATE", "MESSAGE"):
            return "VARCHAR(40)"
        if k in ("SEQ", "CYCLE_ID", "STEP_ID", "QTY", "HTTP_CODE"):
            return "INTEGER"
        return "DOUBLE"

    suffix = "".join(f",\n    {field} {col_type(field)}" for field in fields)
    return (
        f"CREATE TAG TABLE {table} (\n    NAME VARCHAR(40) PRIMARY KEY,\n"
        f"    TIME DATETIME BASETIME,\n    VALUE DOUBLE SUMMARIZED{suffix}\n);"
    )


def load(track, table, rows, tag=None):
    statements = []
    for offset, *values in rows:
        args = ", ".join(repr(v) if v is not None else "NULL" for v in values)
        time = stamp(track, offset) * 1000000
        statements.append(
            f"INSERT INTO {table} VALUES ('{tag or track['sample']}', FROM_TIMESTAMP({time}), {args});"
        )
    return "\n".join(statements) + f"\nEXEC TABLE_FLUSH({table});"


def schema(track):
    key, table = track["id"], track["table"]
    parts = [ddl(table, track["fields"])]
    if key in RELATED:
        other, fields, rows = RELATED[key]
        parts.extend([ddl(other, fields), load(track, other, rows)])
    if key == "it":
        parts.append(
            load(track, table, [[0, 40, 48, 55, 3, 46, 200], [7000, 45, None, 55, 5, 61, 200]], "API_02")
        )
    if key == "robotics":
        parts.append("CREATE LOG TABLE RT_POSE (TS DATETIME, ANGLES DOUBLE[2]);")
        for offset, j1, j2, *_ in track["rows"]:
            parts.append(
                f"INSERT INTO RT_POSE VALUES (FROM_TIMESTAMP({stamp(track, offset) * 1000000}), [{j1},{j2}]);"
            )
        parts.append("EXEC TABLE_FLUSH(RT_POSE);")
    parts.append(f"CREATE LOG TABLE {table}_CHECK (RUN_AT DATETIME, SAMPLES LONG, METRIC DOUBLE);")
    return "\n".join(parts)


def header(track):
    return ["NAME", "TIME", "VALUE", *track["fields"]]


def rows(track):
    return [[track["sample"], stamp(track, off), *rest] for off, *rest in track["rows"]]


def query(track):
    return (
        f"SELECT COUNT(*) AS N, {track['metric']} AS METRIC "
        f"FROM {track['table']} WHERE NAME = '{track['sample']}'"
    )


def texts(track):
    key, table, tag = track["id"], track["table"], track["sample"]
    create = schema(track)
    seed = create + "\n" + load(track, table, track["rows"])
    order = "TIME, SEQ" if key == "finance" else "TIME"
    verify = query(track) + ";"
    result = {
        "schema.sql": create,
        "setup.sql": seed,
        "verify.sql": verify,
        "analysis.sql": ANALYSIS[key],
        "detail.sql": DETAIL[key],
    }
    if key == "energy":
        result["rollup.sql"] = """CREATE ROLLUP RT_POWER_MIN ON RT_POWER(VALUE) INTERVAL 1 MIN;
ALTER ROLLUP RT_POWER_MIN FORCE;
SELECT NAME, ROLLUP('min', 2, TIME) AS BUCKET, COUNT(VALUE) AS N, AVG(VALUE) AS MEAN_KW
FROM RT_POWER GROUP BY NAME, BUCKET ORDER BY BUCKET;"""
    values = rows(track)
    csv_buffer = StringIO()
    writer = csv.writer(csv_buffer, lineterminator="\n")
    writer.writerow(header(track))
    writer.writerows(values)
    result["sample.csv"] = csv_buffer.getvalue()
    result["sample.json"] = json.dumps(
        {"data": {"columns": header(track), "rows": values}}, separators=(",", ":")
    )
    # MQTT CSV uses nanoseconds. Choose one ingestion path per fresh schema.
    result["mqtt.csv"] = "\n".join(",".join(map(str, [name, ms * 1000000, *v])) for name, ms, *v in values)
    result["preview.sql"] = (
        "SELECT TS_MS, READING FROM (\n"
        + "\nUNION ALL ".join(
            f"SELECT {ms} AS TS_MS, {v} AS READING, {j} AS ORD_NO"
            for j, (_, ms, v, *_) in enumerate(values)
        )
        + "\n) ORDER BY ORD_NO;"
    )
    result["dashboard.sql"] = (
        f"SELECT TO_TIMESTAMP(TIME) / 1000000 AS TS_MS, VALUE AS READING\n"
        f"FROM {table} WHERE NAME = '{tag}' ORDER BY {order};"
    )
    result["api.tql"] = f'SQL("{query(track)}")\nJSON()'
    result["summary.tql"] = (
        f'SQL("{query(track)}")\nSQL("INSERT INTO {table}_CHECK VALUES (NOW, ?, ?)", value(0), value(1))'
    )
    result["history.sql"] = (
        f"SELECT RUN_AT, SAMPLES, METRIC FROM {table}_CHECK ORDER BY RUN_AT DESC LIMIT 3;"
    )
    result["process.tql"] = (
        f"SQL(\"SELECT TO_TIMESTAMP(TIME), VALUE FROM {table} WHERE NAME = '{tag}' ORDER BY {order}\")\n"
        f"FILTER(value(1) >= {track['threshold']})\nCSV()"
    )
    result["example.js"] = (
        f"const values = {json.dumps([r[1] for r in track['rows']])};\n"
        f"const matches = values.filter(v => v >= {track['threshold']});\n"
        "console.println(JSON.stringify({ count: matches.length, peak: Math.max(...values) }));"
    )
    result["client.py"] = """import json
import os
from urllib.request import Request, urlopen

base = os.environ.get("NEO_URL", "http://127.0.0.1:5654").rstrip("/")
req = Request(base + "/db/tql/SECTOR/api.tql",
              headers={"Authorization": "Bearer " + os.environ["NEO_TOKEN"]})
with urlopen(req, timeout=5) as response:
    reply = json.load(response)
if not reply["success"]:
    raise RuntimeError(reply["reason"])
count, metric = reply["data"]["rows"][0]
print(count, None if metric is None else round(metric, 6))""".replace("SECTOR", key)
    if key == "manufacturing":
        result["spectrum.tql"] = (ROOT / "static/assets/industrial/pump-spectrum.tql").read_text()
    if key == "robotics":
        result[
            "training.tql"
        ] = """SQL("SELECT TO_TIMESTAMP(a.TIME), a.CYCLE_ID, a.STEP_ID, a.VALUE, a.J2, a.TORQUE_NM, f.VALUE FROM RT_ARM a ASOF JOIN RT_FORCE f ON a.NAME = f.NAME TOLERANCE 500ms ORDER BY a.TIME")
CSV()"""
    if key == "mobility":
        result["route.tql"] = """SQL("SELECT LAT, LON FROM RT_TRIP WHERE NAME='VAN_01' ORDER BY TIME")
SCRIPT({
    var path = [];
    function finalize() {
        $.yield({ type: "polyline", coordinates: path });
    }
},{
    path.push([$.values[0], $.values[1]]);
})
GEOMAP()"""
    return {key: value.strip() + "\n" for key, value in result.items()}


def board(track, sql, preview):
    """Use the exported Neo dashboard format, with no saved workspace or account."""
    obj = json.loads((ROOT / "static/assets/industrial/pump-preview.dsh").read_text())
    key = track["id"]
    variant = "preview" if preview else "dashboard"
    label = f"{track['sample']} · {track['signal']['en']} ({track['unit']})"
    obj.update(id=f"{key}-{variant}", name=variant + ".dsh")
    dash = obj["dashboard"]
    dash["title"] = f"{track['label']['en']} / {variant}"
    dash["timeRange"] = {
        "start": track["start"],
        "end": stamp(track, track["rows"][-1][0]) + 1000,
        "refresh": "Off",
    }
    panel = dash["panels"][0]
    panel["title"] = panel["commonOptions"]["title"] = label
    block = panel["blockList"][0]
    block["customFullTyping"]["text"] = sql
    for index, node in enumerate((panel, block, block["filter"][0], block["values"][0])):
        node["id"] = str(
            uuid5(NAMESPACE_URL, f"https://docs.machbase.com/examples/{key}/{variant}/{index}")
        )
    return json.dumps(obj, ensure_ascii=False, indent=2) + "\n"


def readme(track):
    key = track["id"]
    title = track["table"]
    sample = track["sample"]
    n = len(track["rows"])
    result = f"{n}, {track['expect']}"
    step = f"{key}/api.tql"
    sections = [f"# Machbase 9.0 · {sample} · {title}"]
    text = {
        "kr": f"""1. 새 탭에서 `preview.dsh`를 엽니다. `preview.sql`의 고정값으로 동작합니다.
2. 빈 실습 DB에서 `setup.sql`을 한 번 실행합니다. HTTP 또는 MQTT로 입력할 때는 대신 `schema.sql`만 실행합니다. CSV와 JSON은 밀리초, MQTT CSV는 나노초입니다.
3. `verify.sql`의 결과는 `{result}`입니다. `analysis.sql`과 `detail.sql`로 분석하고 `dashboard.dsh`에서 저장한 데이터를 봅니다.
4. TQL 탭에서 `process.tql`을 실행합니다. `machbase-neo jsh -C @./example.js`로 같은 조건을 시험합니다.
5. Neo에 `{step}` 경로로 저장한 뒤, 실습 토큰을 `NEO_TOKEN` 환경 변수에 설정하고 `python3 client.py`를 실행합니다.
6. `summary.tql`을 한 번 실행하고 `history.sql`로 기록을 확인합니다. 반복 실행은 가이드의 중지 절차까지 확인한 후 시작하세요.""",
        "en": f"""1. Open `preview.dsh` on a new tab. It uses the fixed values in `preview.sql`.
2. Run `setup.sql` once in an empty test database. For HTTP or MQTT input, use only `schema.sql` instead. CSV and JSON use milliseconds, MQTT CSV uses nanoseconds.
3. Expect `{result}` from `verify.sql`. Run `analysis.sql` and `detail.sql`, then open `dashboard.dsh` for stored data.
4. Run `process.tql` in TQL and try the same rule with `machbase-neo jsh -C @./example.js`.
5. Save `api.tql` as `{step}` in Neo. Set `NEO_TOKEN` in the environment and run `python3 client.py`.
6. Run `summary.tql` once, then inspect `history.sql`. Read the stop procedure before scheduling.""",
        "ja": f"""1. 新しいタブで `preview.dsh` を開きます。`preview.sql` の固定値を使います。
2. 空の演習用 DB で `setup.sql` を 1 回実行します。HTTP または MQTT を使う場合は代わりに `schema.sql` だけを実行します。CSV と JSON はミリ秒、MQTT CSV はナノ秒です。
3. `verify.sql` の結果は `{result}` です。`analysis.sql` と `detail.sql` で分析し、`dashboard.dsh` で保存データを表示します。
4. TQL タブで `process.tql` を実行し、`machbase-neo jsh -C @./example.js` で同じ条件を試します。
5. Neo に `{step}` として保存し、環境変数 `NEO_TOKEN` を設定して `python3 client.py` を実行します。
6. `summary.tql` を 1 回実行し `history.sql` で記録を確認します。定期実行の前に停止手順を確認します。""",
    }
    for lang, prefix in LANGS.items():
        base = "https://docs.machbase.com" + prefix
        sections.append(
            f"## {track['label'][lang]}\n\n[Neo]({base}neo/cookbook/{key}/) · [DBMS]({base}dbms/cookbook/{key}/)\n\n{text[lang]}"
        )
    return "\n\n".join(sections) + "\n"


def zip_bytes(files):
    buf = BytesIO()
    with ZipFile(buf, "w") as z:
        for name, value in sorted(files.items()):
            z.writestr(ZipInfo(name), value, compress_type=ZIP_DEFLATED)
    return buf.getvalue()


def verify_manual(track, files):
    """Keep copyable commands, timestamps and downloaded files in sync across languages."""
    slug = track["id"]
    source = ROOT / "content"
    readings = track["rows"]
    if not readings or any(len(row) != len(track["fields"]) + 2 for row in readings):
        raise ValueError(f"Invalid row width for {slug}")
    if any(a[0] > b[0] for a, b in itertools.pairwise(readings)):
        raise ValueError(f"Unordered input for {slug}")
    if slug == "finance" and any(a[3] >= b[3] for a, b in itertools.pairwise(readings)):
        raise ValueError("Trades require an increasing sequence")
    for lang, prefix in LANGS.items():
        neo = (source / "neo/cookbook" / f"{slug}.{lang}.md").read_text()
        dbms = (source / "dbms/cookbook" / f"{slug}.{lang}.md").read_text()
        if (
            f"{prefix}dbms/cookbook/{slug}/#analyze" not in neo
            or f"{prefix}neo/cookbook/{slug}/#dashboard" not in dbms
        ):
            raise ValueError(f"Missing cross-reference for {slug}.{lang}")
        for page in (neo, dbms):
            for literal in (
                f'domain: "{slug}"',
                "{{< sector-lab >}}",
                f"(/assets/examples/{slug}.zip)",
                track["sample"],
                f"**{track['expect']}**",
                files["verify.sql"].strip(),
            ):
                if literal not in page:
                    raise ValueError(f"{slug}.{lang}: missing {literal}")
        for name in files:
            if name != "README.md" and f"(/assets/examples/{slug}/{name})" not in neo + dbms:
                raise ValueError(f"{slug}.{lang}: missing download link for {name}")
        snippets = re.findall(r"(?ms)^```(?:sql|js)\n(.*?)^```", neo)
        for name in (
            "dashboard.sql",
            "verify.sql",
            "example.js",
            "process.tql",
            "api.tql",
            "summary.tql",
            "history.sql",
        ):
            if files[name].strip() not in [block.strip() for block in snippets]:
                raise ValueError(f"{slug}.{lang}: code block differs from {name}")
        for endpoint in (
            f'/db/write/{track["table"]}?timeformat=ms&header=skip"',
            f'/db/write/{track["table"]}?timeformat=ms"',
            f"db/write/{track['table']}:csv -q 1 -f mqtt.csv",
        ):
            if endpoint not in neo:
                raise ValueError(f"{slug}.{lang}: check input options {endpoint}")


def produce(write):
    combined = {}

    def check(path, expected):
        if write:
            path.parent.mkdir(exist_ok=True, parents=True)
            path.write_bytes(expected)
        elif not path.is_file() or path.read_bytes() != expected:
            raise ValueError(f"Outdated exercise: {path}. Run with --write.")

    for track in SECTORS:
        key = track["id"]
        folder = DEST / key
        examples = texts(track)
        for mode in ("preview", "dashboard"):
            examples[mode + ".dsh"] = board(track, examples[mode + ".sql"], mode == "preview")
        examples["README.md"] = readme(track)
        if not write:
            verify_manual(track, examples)
        for name, text in examples.items():
            check(folder / name, text.encode())
            combined[key + "/" + name] = text
        check(DEST / (key + ".zip"), zip_bytes(examples))
    check(DEST / "all.zip", zip_bytes(combined))
    print(f"{len(SECTORS)} tracks, {len(combined)} files and {len(SECTORS) + 1} bundles")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--write", action="store_true", help="rebuild assets from data/sectors.json")
    produce(parser.parse_args().write)
