---
toc: true
title: "Read candles alongside trades and quotes"
weight: 2
domain: "finance"
description: "Match trades to quotes and calculate bars and VWAP."
linkTitle: "Financial markets"
---

**Which quote preceded a trade and how did the bar close?** Use 12 trades and 11 quotes for the
fictional symbol DEMO_A over three minutes. Prices are USD and quantities are shares.
These simulated ticks are for learning.

[Financial markets ZIP](/assets/examples/finance.zip) ·
[sample.csv](/assets/examples/finance/sample.csv) ·
[sample.json](/assets/examples/finance/sample.json) ·
[preview.dsh](/assets/examples/finance/preview.dsh) ·
[dashboard.dsh](/assets/examples/finance/dashboard.dsh)

If your browser displays a file as text, extract the ZIP instead. All sample times are on 2026-01-01 UTC.

## Explore the sample {#sample}

{{< sector-lab >}}

Set one minute and select the first trade. The first candle is **100 · 104 · 98 · 102**, volume 6 and
volume-weighted average price (VWAP) 101 on the blue dashed line.
At three minutes volume is 18 and VWAP is 102.2222. MA3 averages up to three trades ending at the
selected trade. Use the sequence number to distinguish the two prints at second 18.

## Open the preview in Neo {#open}

1. [Install and start Neo](/neo/getting-started/) and sign in to the [web UI](/neo/getting-started/webui/).
2. In a new tab choose **Open a file** and select [preview.dsh](/assets/examples/finance/preview.dsh).
   The fixed values in [preview.sql](/assets/examples/finance/preview.sql) work without a table.
3. Hover over the line to check the reading. Refreshing the preview repeats the same data.

![Three minutes of trades with a high of USD 108 at second 77](/images/examples/finance.png)

## Load the sample into a table {#load}

In `RT_TRADE`, `NAME` identifies `DEMO_A`, `TIME` is the observation time and `VALUE` is trade price (USD).

The script creates `RT_TRADE`, `RT_QUOTE`, `RT_TRADE_CHECK`. Only the Neo automation exercise uses
`RT_TRADE_CHECK`.

**Choose one input path.** If you loaded this database earlier, [check the result](#verify).

- **SQL tab only** — Run the complete [setup.sql](/assets/examples/finance/setup.sql) once in an empty
  practice database, then [verify](#verify).
- **HTTP or MQTT** — Run only [schema.sql](/assets/examples/finance/schema.sql) in an empty practice
  database, then choose one of the three commands below. The file also prepares any related records.

Set `NEO_TOKEN` to a [token](/neo/security/) for your local server.
Run Bash in the extracted exercise folder. Check HTTP `success` and the row count.
On error, inspect stored rows before retrying.

### HTTP · CSV with a header, milliseconds {#csv}

[sample.csv](/assets/examples/finance/sample.csv)

```bash
curl -fsS -H "Authorization: Bearer $NEO_TOKEN" \
  -H "Content-Type: text/csv" --data-binary @sample.csv \
  "http://127.0.0.1:5654/db/write/RT_TRADE?timeformat=ms&header=skip"
```

### HTTP · JSON with explicit columns, milliseconds {#json}

[sample.json](/assets/examples/finance/sample.json)

```bash
curl -fsS -H "Authorization: Bearer $NEO_TOKEN" \
  -H "Content-Type: application/json" --data-binary @sample.json \
  "http://127.0.0.1:5654/db/write/RT_TRADE?timeformat=ms"
```

### MQTT · Headerless CSV, nanoseconds {#mqtt}

[mqtt.csv](/assets/examples/finance/mqtt.csv) · Supply the token as the `mosquitto_pub` username.
Verify delivery in the table after publishing.

```bash
mosquitto_pub -h 127.0.0.1 -p 5653 -u "$NEO_TOKEN" \
  -t db/write/RT_TRADE:csv -q 1 -f mqtt.csv
```

### Check the stored values {#verify}

Run [verify.sql](/assets/examples/finance/verify.sql) for `DEMO_A`. Expect **12 rows**.
Check that **102.222222** is the result for VWAP of all trades (USD).

```sql
SELECT COUNT(*) AS N, CASE WHEN SUM(QTY) > 0 THEN SUM(VALUE * QTY) / SUM(QTY) END AS METRIC FROM RT_TRADE WHERE NAME = 'DEMO_A';
```

If data has yet to appear, run `EXEC TABLE_FLUSH(RT_TRADE);` and query again.
If the count is too high, check for repeated loads and retry in a fresh practice database using one method.

## Compare a threshold in TQL and JSH {#process}

Run [process.tql](/assets/examples/finance/process.tql) in a [TQL](/neo/tql/) tab.
The CSV contains time (ns) and value for **1** readings at or above **105 USD**.

```js
SQL("SELECT TO_TIMESTAMP(TIME), VALUE FROM RT_TRADE WHERE NAME = 'DEMO_A' ORDER BY TIME, SEQ")
FILTER(value(1) >= 105)
CSV()
```

Use [JSH](/neo/jsh/) to test the same rule on the array in
[example.js](/assets/examples/finance/example.js). This script runs independently of the database.
Change the threshold in both files and compare counts.

```js
const values = [100, 104, 98, 102, 103, 108, 101, 104, 104, 99, 100, 103];
const matches = values.filter(v => v >= 105);
console.println(JSON.stringify({ count: matches.length, peak: Math.max(...values) }));
```

```bash
machbase-neo jsh -C @./example.js
```

```json
{"count": 1, "peak": 108}
```

## Analyze the stored data {#analyze}

Compare the two prices at second 18 with the bars and volumes in `analysis.sql`.
Use `detail.sql` to match quotes and compute moving averages and volatility.
Explore [Go and ROLLUP](/neo/tutorials/stock-rollup/) for longer histories.

[analysis.sql](/assets/examples/finance/analysis.sql) ·
[detail.sql](/assets/examples/finance/detail.sql) ·
[Calculate one-minute OHLC and volume-weighted average price (VWAP) · DBMS](/dbms/cookbook/finance/#analyze)

## Chart the stored values {#dashboard}

Open [dashboard.dsh](/assets/examples/finance/dashboard.dsh) in a new tab and compare it with the
preview. It reads trade price from `RT_TRADE`. To build it yourself, use
**Dashboard → + → Line → Series → Switch to typing**, paste
[dashboard.sql](/assets/examples/finance/dashboard.sql) and choose **Apply → Save**.

```sql
SELECT TO_TIMESTAMP(TIME) / 1000000 AS TS_MS, VALUE AS READING
FROM RT_TRADE WHERE NAME = 'DEMO_A' ORDER BY TIME, SEQ;
```

**TIME** · 2026-01-01 00:00:00 – 00:02:56 UTC

Korea and Japan · 2026-01-01 09:00:00 – 09:02:56 (UTC+9)

The first column is milliseconds. If the panel is blank, check the display time zone and the fixed
range. For a live chart, choose a rolling range and limit the SQL to that range as well.

## Read the result from an app {#api}

Create a `finance` folder in the [web UI](/neo/getting-started/webui/).
Save [api.tql](/assets/examples/finance/api.tql) as `finance/api.tql`.
`N` counts rows and `METRIC` gives VWAP of all trades (USD).

```js
SQL("SELECT COUNT(*) AS N, CASE WHEN SUM(QTY) > 0 THEN SUM(VALUE * QTY) / SUM(QTY) END AS METRIC FROM RT_TRADE WHERE NAME = 'DEMO_A'")
JSON()
```

Run [client.py](/assets/examples/finance/client.py) with `NEO_TOKEN` set.
It uses `http://127.0.0.1:5654` by default. Set `NEO_URL` to change servers.
Check the token and permissions on authentication errors and the saved path on a 404.

```bash
python3 client.py
# 12 102.222222
```

## Record and stop periodic checks {#timer}

1. Save [summary.tql](/assets/examples/finance/summary.tql) as `finance/summary.tql` and run it once
   by hand.

```js
SQL("SELECT COUNT(*) AS N, CASE WHEN SUM(QTY) > 0 THEN SUM(VALUE * QTY) / SUM(QTY) END AS METRIC FROM RT_TRADE WHERE NAME = 'DEMO_A'")
SQL("INSERT INTO RT_TRADE_CHECK VALUES (NOW, ?, ?)", value(0), value(1))
```

2. Check [history.sql](/assets/examples/finance/history.sql) for `SAMPLES=12` and `METRIC=102.222222`.
   `RUN_AT` is the execution time.
3. For periodic checks, create a [timer](/neo/timer/) with ID `check_finance`, schedule `@every 1m`
   and file `finance/summary.tql`. **Leave auto-start off** and start it manually.
4. After two intervals, check run times with the query below and **stop** the timer.
   Confirm that no row appears in the next minute, then remove only your test timer.

```sql
SELECT RUN_AT, SAMPLES, METRIC FROM RT_TRADE_CHECK ORDER BY RUN_AT DESC LIMIT 3;
```

Each check rereads the complete sample, so repeated values are expected.
The records remain after stopping. Define a query window and a retention period before using live data.

[Related showcase](/neo/showcases/binance/) · [More exercises](/neo/cookbook/)
