---
toc: true
title: "Trace API errors and server load"
weight: 3
domain: "it"
description: "Compare request latency with server load before an error."
linkTitle: "IT infrastructure"
---

**Why did requests fail when CPU use looks normal now?** Inspect eight requests on API_01 and two
separate error events. Each row is one request with its latency (ms), HTTP status, CPU, memory and
disk use (%) and received data (MB).

[IT infrastructure ZIP](/assets/examples/it.zip) · [sample.csv](/assets/examples/it/sample.csv) ·
[sample.json](/assets/examples/it/sample.json) · [preview.dsh](/assets/examples/it/preview.dsh) ·
[dashboard.dsh](/assets/examples/it/dashboard.dsh)

If your browser displays a file as text, extract the ZIP instead. All sample times are on 2026-01-01 UTC.

## Explore the sample {#sample}

{{< sector-lab >}}

With all eight seconds visible, the CPU threshold selects two requests at 85% and one at 95%.
Two HTTP responses are still 500 or higher, leaving the error rate at 25%.
Select seconds 4–7 and compare 610 ms at second 4 with 48 ms at second 7.

## Open the preview in Neo {#open}

1. [Install and start Neo](/neo/getting-started/) and sign in to the [web UI](/neo/getting-started/webui/).
2. In a new tab choose **Open a file** and select [preview.dsh](/assets/examples/it/preview.dsh).
   The fixed values in [preview.sql](/assets/examples/it/preview.sql) work without a table.
3. Hover over the line to check the reading. Refreshing the preview repeats the same data.

![CPU use on API_01 peaking at 96% at second 4](/images/examples/it.png)

## Load the sample into a table {#load}

In `RT_HOST`, `NAME` identifies `API_01`, `TIME` is the observation time and `VALUE` is cpu use (%).

The script creates `RT_HOST`, `RT_ERROR`, `RT_HOST_CHECK`. Only the Neo automation exercise uses
`RT_HOST_CHECK`.

**Choose one input path.** If you loaded this database earlier, [check the result](#verify).

- **SQL tab only** — Run the complete [setup.sql](/assets/examples/it/setup.sql) once in an empty
  practice database, then [verify](#verify).
- **HTTP or MQTT** — Run only [schema.sql](/assets/examples/it/schema.sql) in an empty practice
  database, then choose one of the three commands below. The file also prepares any related records.

Set `NEO_TOKEN` to a [token](/neo/security/) for your local server.
Run Bash in the extracted exercise folder. Check HTTP `success` and the row count.
On error, inspect stored rows before retrying.

### HTTP · CSV with a header, milliseconds {#csv}

[sample.csv](/assets/examples/it/sample.csv)

```bash
curl -fsS -H "Authorization: Bearer $NEO_TOKEN" \
  -H "Content-Type: text/csv" --data-binary @sample.csv \
  "http://127.0.0.1:5654/db/write/RT_HOST?timeformat=ms&header=skip"
```

### HTTP · JSON with explicit columns, milliseconds {#json}

[sample.json](/assets/examples/it/sample.json)

```bash
curl -fsS -H "Authorization: Bearer $NEO_TOKEN" \
  -H "Content-Type: application/json" --data-binary @sample.json \
  "http://127.0.0.1:5654/db/write/RT_HOST?timeformat=ms"
```

### MQTT · Headerless CSV, nanoseconds {#mqtt}

[mqtt.csv](/assets/examples/it/mqtt.csv) · Supply the token as the `mosquitto_pub` username.
Verify delivery in the table after publishing.

```bash
mosquitto_pub -h 127.0.0.1 -p 5653 -u "$NEO_TOKEN" \
  -t db/write/RT_HOST:csv -q 1 -f mqtt.csv
```

### Check the stored values {#verify}

Run [verify.sql](/assets/examples/it/verify.sql) for `API_01`. Expect **8 rows**.
Check that **25** is the result for HTTP responses with status ≥ 500 (%).

```sql
SELECT COUNT(*) AS N, 100.0 * SUM(CASE WHEN HTTP_CODE >= 500 THEN 1 ELSE 0 END) / COUNT(*) AS METRIC FROM RT_HOST WHERE NAME = 'API_01';
```

If data has yet to appear, run `EXEC TABLE_FLUSH(RT_HOST);` and query again.
If the count is too high, check for repeated loads and retry in a fresh practice database using one method.

## Compare a threshold in TQL and JSH {#process}

Run [process.tql](/assets/examples/it/process.tql) in a [TQL](/neo/tql/) tab.
The CSV contains time (ns) and value for **2** readings at or above **85 %**.

```js
SQL("SELECT TO_TIMESTAMP(TIME), VALUE FROM RT_HOST WHERE NAME = 'API_01' ORDER BY TIME")
FILTER(value(1) >= 85)
CSV()
```

Use [JSH](/neo/jsh/) to test the same rule on the array in
[example.js](/assets/examples/it/example.js). This script runs independently of the database.
Change the threshold in both files and compare counts.

```js
const values = [33, 38, 58, 91, 96, 70, 40, 35];
const matches = values.filter(v => v >= 85);
console.println(JSON.stringify({ count: matches.length, peak: Math.max(...values) }));
```

```bash
machbase-neo jsh -C @./example.js
```

```json
{"count": 2, "peak": 96}
```

## Analyze the stored data {#analyze}

Pair the CPU peak with the error messages in `analysis.sql`. Compare recent values for the two servers
and inspect the latency distribution with `detail.sql`.

[analysis.sql](/assets/examples/it/analysis.sql) · [detail.sql](/assets/examples/it/detail.sql) ·
[Find load just before each error · DBMS](/dbms/cookbook/it/#analyze)

## Chart the stored values {#dashboard}

Open [dashboard.dsh](/assets/examples/it/dashboard.dsh) in a new tab and compare it with the preview.
It reads cpu use from `RT_HOST`. To build it yourself, use
**Dashboard → + → Line → Series → Switch to typing**, paste
[dashboard.sql](/assets/examples/it/dashboard.sql) and choose **Apply → Save**.

```sql
SELECT TO_TIMESTAMP(TIME) / 1000000 AS TS_MS, VALUE AS READING
FROM RT_HOST WHERE NAME = 'API_01' ORDER BY TIME;
```

**TIME** · 2026-01-01 00:00:00 – 00:00:08 UTC

Korea and Japan · 2026-01-01 09:00:00 – 09:00:08 (UTC+9)

The first column is milliseconds. If the panel is blank, check the display time zone and the fixed
range. For a live chart, choose a rolling range and limit the SQL to that range as well.

## Read the result from an app {#api}

Create a `it` folder in the [web UI](/neo/getting-started/webui/).
Save [api.tql](/assets/examples/it/api.tql) as `it/api.tql`.
`N` counts rows and `METRIC` gives HTTP responses with status ≥ 500 (%).

```js
SQL("SELECT COUNT(*) AS N, 100.0 * SUM(CASE WHEN HTTP_CODE >= 500 THEN 1 ELSE 0 END) / COUNT(*) AS METRIC FROM RT_HOST WHERE NAME = 'API_01'")
JSON()
```

Run [client.py](/assets/examples/it/client.py) with `NEO_TOKEN` set.
It uses `http://127.0.0.1:5654` by default. Set `NEO_URL` to change servers.
Check the token and permissions on authentication errors and the saved path on a 404.

```bash
python3 client.py
# 8 25
```

## Record and stop periodic checks {#timer}

1. Save [summary.tql](/assets/examples/it/summary.tql) as `it/summary.tql` and run it once by hand.

```js
SQL("SELECT COUNT(*) AS N, 100.0 * SUM(CASE WHEN HTTP_CODE >= 500 THEN 1 ELSE 0 END) / COUNT(*) AS METRIC FROM RT_HOST WHERE NAME = 'API_01'")
SQL("INSERT INTO RT_HOST_CHECK VALUES (NOW, ?, ?)", value(0), value(1))
```

2. Check [history.sql](/assets/examples/it/history.sql) for `SAMPLES=8` and `METRIC=25`.
   `RUN_AT` is the execution time.
3. For periodic checks, create a [timer](/neo/timer/) with ID `check_it`, schedule `@every 1m` and
   file `it/summary.tql`. **Leave auto-start off** and start it manually.
4. After two intervals, check run times with the query below and **stop** the timer.
   Confirm that no row appears in the next minute, then remove only your test timer.

```sql
SELECT RUN_AT, SAMPLES, METRIC FROM RT_HOST_CHECK ORDER BY RUN_AT DESC LIMIT 3;
```

Each check rereads the complete sample, so repeated values are expected.
The records remain after stopping. Define a query window and a retention period before using live data.

[Related showcase](/neo/showcases/monitoring_statz/) · [More exercises](/neo/cookbook/)
