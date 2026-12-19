---
toc: true
title: "Inspect vibration before a pump stops"
weight: 1
domain: "manufacturing"
description: "Find the last reading before a pump stops."
linkTitle: "Manufacturing"
---

**How strong was the vibration just before the pump stopped?** Velocity, current and temperature
arrive every second. The stop event occurs at 3.5 s. Align the records so a later sample cannot be
mistaken for evidence preceding the stop.

[Manufacturing ZIP](/assets/examples/manufacturing.zip) ·
[sample.csv](/assets/examples/manufacturing/sample.csv) ·
[sample.json](/assets/examples/manufacturing/sample.json) ·
[preview.dsh](/assets/examples/manufacturing/preview.dsh) ·
[dashboard.dsh](/assets/examples/manufacturing/dashboard.dsh)

If your browser displays a file as text, extract the ZIP instead. All sample times are on 2026-01-01 UTC.

## Explore the sample {#sample}

{{< sector-lab >}}

Select second 3. The reading rises from 2.3 to 7.8 mm/s. Set the window to 4 s for a mean of 3.65,
then 8 s for 3.25. A mean alone can hide a spike.

## Open the preview in Neo {#open}

1. [Install and start Neo](/neo/getting-started/) and sign in to the [web UI](/neo/getting-started/webui/).
2. In a new tab choose **Open a file** and select
   [preview.dsh](/assets/examples/manufacturing/preview.dsh). The fixed values in
   [preview.sql](/assets/examples/manufacturing/preview.sql) work without a table.
3. Hover over the line to check the reading. Refreshing the preview repeats the same data.

![Peak vibration of 7.8 mm/s at second 3, just before the stop](/images/examples/manufacturing.png)

## Load the sample into a table {#load}

In `RT_PUMP`, `NAME` identifies `PUMP_07`, `TIME` is the observation time and `VALUE` is vibration (mm/s).

The script creates `RT_PUMP`, `RT_STOP`, `RT_PUMP_CHECK`. Only the Neo automation exercise uses
`RT_PUMP_CHECK`.

**Choose one input path.** If you loaded this database earlier, [check the result](#verify).

- **SQL tab only** — Run the complete [setup.sql](/assets/examples/manufacturing/setup.sql) once in an
  empty practice database, then [verify](#verify).
- **HTTP or MQTT** — Run only [schema.sql](/assets/examples/manufacturing/schema.sql) in an empty
  practice database, then choose one of the three commands below. The file also prepares any related records.

Set `NEO_TOKEN` to a [token](/neo/security/) for your local server.
Run Bash in the extracted exercise folder. Check HTTP `success` and the row count.
On error, inspect stored rows before retrying.

### HTTP · CSV with a header, milliseconds {#csv}

[sample.csv](/assets/examples/manufacturing/sample.csv)

```bash
curl -fsS -H "Authorization: Bearer $NEO_TOKEN" \
  -H "Content-Type: text/csv" --data-binary @sample.csv \
  "http://127.0.0.1:5654/db/write/RT_PUMP?timeformat=ms&header=skip"
```

### HTTP · JSON with explicit columns, milliseconds {#json}

[sample.json](/assets/examples/manufacturing/sample.json)

```bash
curl -fsS -H "Authorization: Bearer $NEO_TOKEN" \
  -H "Content-Type: application/json" --data-binary @sample.json \
  "http://127.0.0.1:5654/db/write/RT_PUMP?timeformat=ms"
```

### MQTT · Headerless CSV, nanoseconds {#mqtt}

[mqtt.csv](/assets/examples/manufacturing/mqtt.csv) · Supply the token as the `mosquitto_pub`
username. Verify delivery in the table after publishing.

```bash
mosquitto_pub -h 127.0.0.1 -p 5653 -u "$NEO_TOKEN" \
  -t db/write/RT_PUMP:csv -q 1 -f mqtt.csv
```

### Check the stored values {#verify}

Run [verify.sql](/assets/examples/manufacturing/verify.sql) for `PUMP_07`. Expect **8 rows**.
Check that **7.8** is the result for Peak vibration (mm/s).

```sql
SELECT COUNT(*) AS N, MAX(VALUE) AS METRIC FROM RT_PUMP WHERE NAME = 'PUMP_07';
```

If data has yet to appear, run `EXEC TABLE_FLUSH(RT_PUMP);` and query again.
If the count is too high, check for repeated loads and retry in a fresh practice database using one method.

## Compare a threshold in TQL and JSH {#process}

Run [process.tql](/assets/examples/manufacturing/process.tql) in a [TQL](/neo/tql/) tab.
The CSV contains time (ns) and value for **2** readings at or above **4 mm/s**.

```js
SQL("SELECT TO_TIMESTAMP(TIME), VALUE FROM RT_PUMP WHERE NAME = 'PUMP_07' ORDER BY TIME")
FILTER(value(1) >= 4)
CSV()
```

Use [JSH](/neo/jsh/) to test the same rule on the array in
[example.js](/assets/examples/manufacturing/example.js). This script runs independently of the
database. Change the threshold in both files and compare counts.

```js
const values = [2.1, 2.4, 2.3, 7.8, 4.1, 2.5, 2.2, 2.6];
const matches = values.filter(v => v >= 4);
console.println(JSON.stringify({ count: matches.length, peak: Math.max(...values) }));
```

```bash
machbase-neo jsh -C @./example.js
```

```json
{"count": 2, "peak": 7.8}
```

## Analyze the stored data {#analyze}

Run [spectrum.tql](/assets/examples/manufacturing/spectrum.tql) for a separate synthetic waveform at 5
ms intervals. Look for peaks near 16 and 32 Hz. Eight one-second summaries cannot recover this
signal. Compare both in [interval analysis and FFT](/neo/analysis/).

[analysis.sql](/assets/examples/manufacturing/analysis.sql) ·
[detail.sql](/assets/examples/manufacturing/detail.sql) ·
[Find the last sample before a stop · DBMS](/dbms/cookbook/manufacturing/#analyze)

## Chart the stored values {#dashboard}

Open [dashboard.dsh](/assets/examples/manufacturing/dashboard.dsh) in a new tab and compare it with
the preview. It reads vibration from `RT_PUMP`. To build it yourself, use
**Dashboard → + → Line → Series → Switch to typing**, paste
[dashboard.sql](/assets/examples/manufacturing/dashboard.sql) and choose **Apply → Save**.

```sql
SELECT TO_TIMESTAMP(TIME) / 1000000 AS TS_MS, VALUE AS READING
FROM RT_PUMP WHERE NAME = 'PUMP_07' ORDER BY TIME;
```

**TIME** · 2026-01-01 00:00:00 – 00:00:08 UTC

Korea and Japan · 2026-01-01 09:00:00 – 09:00:08 (UTC+9)

The first column is milliseconds. If the panel is blank, check the display time zone and the fixed
range. For a live chart, choose a rolling range and limit the SQL to that range as well.

## Read the result from an app {#api}

Create a `manufacturing` folder in the [web UI](/neo/getting-started/webui/).
Save [api.tql](/assets/examples/manufacturing/api.tql) as `manufacturing/api.tql`.
`N` counts rows and `METRIC` gives Peak vibration (mm/s).

```js
SQL("SELECT COUNT(*) AS N, MAX(VALUE) AS METRIC FROM RT_PUMP WHERE NAME = 'PUMP_07'")
JSON()
```

Run [client.py](/assets/examples/manufacturing/client.py) with `NEO_TOKEN` set.
It uses `http://127.0.0.1:5654` by default. Set `NEO_URL` to change servers.
Check the token and permissions on authentication errors and the saved path on a 404.

```bash
python3 client.py
# 8 7.8
```

## Record and stop periodic checks {#timer}

1. Save [summary.tql](/assets/examples/manufacturing/summary.tql) as `manufacturing/summary.tql` and
   run it once by hand.

```js
SQL("SELECT COUNT(*) AS N, MAX(VALUE) AS METRIC FROM RT_PUMP WHERE NAME = 'PUMP_07'")
SQL("INSERT INTO RT_PUMP_CHECK VALUES (NOW, ?, ?)", value(0), value(1))
```

2. Check [history.sql](/assets/examples/manufacturing/history.sql) for `SAMPLES=8` and `METRIC=7.8`.
   `RUN_AT` is the execution time.
3. For periodic checks, create a [timer](/neo/timer/) with ID `check_manufacturing`, schedule
   `@every 1m` and file `manufacturing/summary.tql`. **Leave auto-start off** and start it manually.
4. After two intervals, check run times with the query below and **stop** the timer.
   Confirm that no row appears in the next minute, then remove only your test timer.

```sql
SELECT RUN_AT, SAMPLES, METRIC FROM RT_PUMP_CHECK ORDER BY RUN_AT DESC LIMIT 3;
```

Each check rereads the complete sample, so repeated values are expected.
The records remain after stopping. Define a query window and a retention period before using live data.

[Related showcase](/neo/showcases/bearing_vib/) · [More exercises](/neo/cookbook/)
