---
toc: true
title: "Locate power peaks and missing minutes"
weight: 4
domain: "energy"
description: "Calculate energy use and distinguish gaps from meter resets."
linkTitle: "Energy"
---

**Was consumption zero or was a reading missing?** Six readings cover seven minutes.
Each has mean power (kW) for the minute starting at its timestamp, voltage (V), current (A) and a
cumulative register (kWh). Consumption for the missing minute is unknown.

[Energy ZIP](/assets/examples/energy.zip) · [sample.csv](/assets/examples/energy/sample.csv) ·
[sample.json](/assets/examples/energy/sample.json) ·
[preview.dsh](/assets/examples/energy/preview.dsh) · [dashboard.dsh](/assets/examples/energy/dashboard.dsh)

If your browser displays a file as text, extract the ZIP instead. All sample times are on 2026-01-01 UTC.

## Explore the sample {#sample}

{{< sector-lab >}}

Select seven minutes. There is no row at 01:00 UTC, and a measured zero at 01:01.
The six observed minutes total 0.60 kWh with one missing minute.
At 01:02 check the 12 kW peak and the change in the register.

## Open the preview in Neo {#open}

1. [Install and start Neo](/neo/getting-started/) and sign in to the [web UI](/neo/getting-started/webui/).
2. In a new tab choose **Open a file** and select [preview.dsh](/assets/examples/energy/preview.dsh).
   The fixed values in [preview.sql](/assets/examples/energy/preview.sql) work without a table.
3. Hover over the line to check the reading. Refreshing the preview repeats the same data.

![Zero at 01:01 UTC followed by a 12 kW peak](/images/examples/energy.png)

## Load the sample into a table {#load}

In `RT_POWER`, `NAME` identifies `METER_01`, `TIME` is the observation time and `VALUE` is mean power
per minute (kW).

The script creates `RT_POWER`, `RT_POWER_CHECK`. Only the Neo automation exercise uses `RT_POWER_CHECK`.

**Choose one input path.** If you loaded this database earlier, [check the result](#verify).

- **SQL tab only** — Run the complete [setup.sql](/assets/examples/energy/setup.sql) once in an empty
  practice database, then [verify](#verify).
- **HTTP or MQTT** — Run only [schema.sql](/assets/examples/energy/schema.sql) in an empty practice
  database, then choose one of the three commands below. The file also prepares any related records.

Set `NEO_TOKEN` to a [token](/neo/security/) for your local server.
Run Bash in the extracted exercise folder. Check HTTP `success` and the row count.
On error, inspect stored rows before retrying.

### HTTP · CSV with a header, milliseconds {#csv}

[sample.csv](/assets/examples/energy/sample.csv)

```bash
curl -fsS -H "Authorization: Bearer $NEO_TOKEN" \
  -H "Content-Type: text/csv" --data-binary @sample.csv \
  "http://127.0.0.1:5654/db/write/RT_POWER?timeformat=ms&header=skip"
```

### HTTP · JSON with explicit columns, milliseconds {#json}

[sample.json](/assets/examples/energy/sample.json)

```bash
curl -fsS -H "Authorization: Bearer $NEO_TOKEN" \
  -H "Content-Type: application/json" --data-binary @sample.json \
  "http://127.0.0.1:5654/db/write/RT_POWER?timeformat=ms"
```

### MQTT · Headerless CSV, nanoseconds {#mqtt}

[mqtt.csv](/assets/examples/energy/mqtt.csv) · Supply the token as the `mosquitto_pub` username.
Verify delivery in the table after publishing.

```bash
mosquitto_pub -h 127.0.0.1 -p 5653 -u "$NEO_TOKEN" \
  -t db/write/RT_POWER:csv -q 1 -f mqtt.csv
```

### Check the stored values {#verify}

Run [verify.sql](/assets/examples/energy/verify.sql) for `METER_01`. Expect **6 rows**.
Check that **0.6** is the result for Observed energy (kWh).

```sql
SELECT COUNT(*) AS N, SUM(VALUE) / 60.0 AS METRIC FROM RT_POWER WHERE NAME = 'METER_01';
```

If data has yet to appear, run `EXEC TABLE_FLUSH(RT_POWER);` and query again.
If the count is too high, check for repeated loads and retry in a fresh practice database using one method.

## Compare a threshold in TQL and JSH {#process}

Run [process.tql](/assets/examples/energy/process.tql) in a [TQL](/neo/tql/) tab.
The CSV contains time (ns) and value for **2** readings at or above **9 kW**.

```js
SQL("SELECT TO_TIMESTAMP(TIME), VALUE FROM RT_POWER WHERE NAME = 'METER_01' ORDER BY TIME")
FILTER(value(1) >= 9)
CSV()
```

Use [JSH](/neo/jsh/) to test the same rule on the array in
[example.js](/assets/examples/energy/example.js). This script runs independently of the database.
Change the threshold in both files and compare counts.

```js
const values = [3, 6, 9, 0, 12, 6];
const matches = values.filter(v => v >= 9);
console.println(JSON.stringify({ count: matches.length, peak: Math.max(...values) }));
```

```bash
machbase-neo jsh -C @./example.js
```

```json
{"count": 2, "peak": 12}
```

## Analyze the stored data {#analyze}

A line between points can hide a gap. Inspect `GAP_S` and `RESET_FLAG` in `analysis.sql` before
calculating hourly and daily totals with `detail.sql`.

[analysis.sql](/assets/examples/energy/analysis.sql) ·
[detail.sql](/assets/examples/energy/detail.sql) ·
[Separate gaps from meter resets · DBMS](/dbms/cookbook/energy/#analyze)

## Chart the stored values {#dashboard}

Open [dashboard.dsh](/assets/examples/energy/dashboard.dsh) in a new tab and compare it with the
preview. It reads mean power per minute from `RT_POWER`. To build it yourself, use
**Dashboard → + → Line → Series → Switch to typing**, paste
[dashboard.sql](/assets/examples/energy/dashboard.sql) and choose **Apply → Save**.

```sql
SELECT TO_TIMESTAMP(TIME) / 1000000 AS TS_MS, VALUE AS READING
FROM RT_POWER WHERE NAME = 'METER_01' ORDER BY TIME;
```

**TIME** · 2026-01-01 00:57:00 – 01:03:01 UTC

Korea and Japan · 2026-01-01 09:57:00 – 10:03:01 (UTC+9)

The first column is milliseconds. If the panel is blank, check the display time zone and the fixed
range. For a live chart, choose a rolling range and limit the SQL to that range as well.

## Read the result from an app {#api}

Create a `energy` folder in the [web UI](/neo/getting-started/webui/).
Save [api.tql](/assets/examples/energy/api.tql) as `energy/api.tql`.
`N` counts rows and `METRIC` gives Observed energy (kWh).

```js
SQL("SELECT COUNT(*) AS N, SUM(VALUE) / 60.0 AS METRIC FROM RT_POWER WHERE NAME = 'METER_01'")
JSON()
```

Run [client.py](/assets/examples/energy/client.py) with `NEO_TOKEN` set.
It uses `http://127.0.0.1:5654` by default. Set `NEO_URL` to change servers.
Check the token and permissions on authentication errors and the saved path on a 404.

```bash
python3 client.py
# 6 0.6
```

## Record and stop periodic checks {#timer}

1. Save [summary.tql](/assets/examples/energy/summary.tql) as `energy/summary.tql` and run it once by hand.

```js
SQL("SELECT COUNT(*) AS N, SUM(VALUE) / 60.0 AS METRIC FROM RT_POWER WHERE NAME = 'METER_01'")
SQL("INSERT INTO RT_POWER_CHECK VALUES (NOW, ?, ?)", value(0), value(1))
```

2. Check [history.sql](/assets/examples/energy/history.sql) for `SAMPLES=6` and `METRIC=0.6`.
   `RUN_AT` is the execution time.
3. For periodic checks, create a [timer](/neo/timer/) with ID `check_energy`, schedule `@every 1m` and
   file `energy/summary.tql`. **Leave auto-start off** and start it manually.
4. After two intervals, check run times with the query below and **stop** the timer.
   Confirm that no row appears in the next minute, then remove only your test timer.

```sql
SELECT RUN_AT, SAMPLES, METRIC FROM RT_POWER_CHECK ORDER BY RUN_AT DESC LIMIT 3;
```

Each check rereads the complete sample, so repeated values are expected.
The records remain after stopping. Define a query window and a retention period before using live data.

[Related showcase](/neo/showcases/ess_analysis/) · [More exercises](/neo/cookbook/)
