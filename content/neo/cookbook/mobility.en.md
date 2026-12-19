---
toc: true
title: "Find stops and braking on a delivery route"
weight: 5
domain: "mobility"
description: "Locate stops and hard braking along a GPS track."
linkTitle: "Mobility & logistics"
---

**Where did the delivery van stop or brake hard?** The simulated delivery van reports position, speed
(km/h), acceleration (m/s²), yaw rate (°/s) and odometer (m) every 10 seconds.
Assume each speed holds until the next reading.

[Mobility & logistics ZIP](/assets/examples/mobility.zip) ·
[sample.csv](/assets/examples/mobility/sample.csv) ·
[sample.json](/assets/examples/mobility/sample.json) ·
[preview.dsh](/assets/examples/mobility/preview.dsh) ·
[dashboard.dsh](/assets/examples/mobility/dashboard.dsh)

If your browser displays a file as text, extract the ZIP instead. All sample times are on 2026-01-01 UTC.

## Explore the sample {#sample}

{{< sector-lab >}}

Play the sequence and scrub to second 40 to see 18 km/h and −3.5 m/s².
At seconds 50 and 60 the speed is zero and the marker stays put.
At second 80 the odometer reads 550 m. Playback is accelerated.

## Open the preview in Neo {#open}

1. [Install and start Neo](/neo/getting-started/) and sign in to the [web UI](/neo/getting-started/webui/).
2. In a new tab choose **Open a file** and select
   [preview.dsh](/assets/examples/mobility/preview.dsh). The fixed values in
   [preview.sql](/assets/examples/mobility/preview.sql) work without a table.
3. Hover over the line to check the reading. Refreshing the preview repeats the same data.

![Speed decreasing from 54 km/h to a stop](/images/examples/mobility.png)

## Load the sample into a table {#load}

In `RT_TRIP`, `NAME` identifies `VAN_01`, `TIME` is the observation time and `VALUE` is speed (km/h).

The script creates `RT_TRIP`, `RT_TRIP_CHECK`. Only the Neo automation exercise uses `RT_TRIP_CHECK`.

**Choose one input path.** If you loaded this database earlier, [check the result](#verify).

- **SQL tab only** — Run the complete [setup.sql](/assets/examples/mobility/setup.sql) once in an
  empty practice database, then [verify](#verify).
- **HTTP or MQTT** — Run only [schema.sql](/assets/examples/mobility/schema.sql) in an empty practice
  database, then choose one of the three commands below. The file also prepares any related records.

Set `NEO_TOKEN` to a [token](/neo/security/) for your local server.
Run Bash in the extracted exercise folder. Check HTTP `success` and the row count.
On error, inspect stored rows before retrying.

### HTTP · CSV with a header, milliseconds {#csv}

[sample.csv](/assets/examples/mobility/sample.csv)

```bash
curl -fsS -H "Authorization: Bearer $NEO_TOKEN" \
  -H "Content-Type: text/csv" --data-binary @sample.csv \
  "http://127.0.0.1:5654/db/write/RT_TRIP?timeformat=ms&header=skip"
```

### HTTP · JSON with explicit columns, milliseconds {#json}

[sample.json](/assets/examples/mobility/sample.json)

```bash
curl -fsS -H "Authorization: Bearer $NEO_TOKEN" \
  -H "Content-Type: application/json" --data-binary @sample.json \
  "http://127.0.0.1:5654/db/write/RT_TRIP?timeformat=ms"
```

### MQTT · Headerless CSV, nanoseconds {#mqtt}

[mqtt.csv](/assets/examples/mobility/mqtt.csv) · Supply the token as the `mosquitto_pub` username.
Verify delivery in the table after publishing.

```bash
mosquitto_pub -h 127.0.0.1 -p 5653 -u "$NEO_TOKEN" \
  -t db/write/RT_TRIP:csv -q 1 -f mqtt.csv
```

### Check the stored values {#verify}

Run [verify.sql](/assets/examples/mobility/verify.sql) for `VAN_01`. Expect **9 rows**.
Check that **550** is the result for Trip distance (m).

```sql
SELECT COUNT(*) AS N, MAX(ODO_M) - MIN(ODO_M) AS METRIC FROM RT_TRIP WHERE NAME = 'VAN_01';
```

If data has yet to appear, run `EXEC TABLE_FLUSH(RT_TRIP);` and query again.
If the count is too high, check for repeated loads and retry in a fresh practice database using one method.

## Compare a threshold in TQL and JSH {#process}

Run [process.tql](/assets/examples/mobility/process.tql) in a [TQL](/neo/tql/) tab.
The CSV contains time (ns) and value for **2** readings at or above **50 km/h**.

```js
SQL("SELECT TO_TIMESTAMP(TIME), VALUE FROM RT_TRIP WHERE NAME = 'VAN_01' ORDER BY TIME")
FILTER(value(1) >= 50)
CSV()
```

Use [JSH](/neo/jsh/) to test the same rule on the array in
[example.js](/assets/examples/mobility/example.js). This script runs independently of the database.
Change the threshold in both files and compare counts.

```js
const values = [0, 36, 54, 54, 18, 0, 0, 36, 0];
const matches = values.filter(v => v >= 50);
console.println(JSON.stringify({ count: matches.length, peak: Math.max(...values) }));
```

```bash
machbase-neo jsh -C @./example.js
```

```json
{"count": 2, "peak": 54}
```

## Analyze the stored data {#analyze}

The plot connects coordinates locally. Run [route.tql](/assets/examples/mobility/route.tql) for a map.
Pass latitude first, then longitude to `GEOMAP`. Background tiles may require network access.
Match the braking times and coordinates from `detail.sql`.

[analysis.sql](/assets/examples/mobility/analysis.sql) ·
[detail.sql](/assets/examples/mobility/detail.sql) ·
[Compute stopped time and average speed · DBMS](/dbms/cookbook/mobility/#analyze)

## Chart the stored values {#dashboard}

Open [dashboard.dsh](/assets/examples/mobility/dashboard.dsh) in a new tab and compare it with the
preview. It reads speed from `RT_TRIP`. To build it yourself, use
**Dashboard → + → Line → Series → Switch to typing**, paste
[dashboard.sql](/assets/examples/mobility/dashboard.sql) and choose **Apply → Save**.

```sql
SELECT TO_TIMESTAMP(TIME) / 1000000 AS TS_MS, VALUE AS READING
FROM RT_TRIP WHERE NAME = 'VAN_01' ORDER BY TIME;
```

**TIME** · 2026-01-01 00:00:00 – 00:01:21 UTC

Korea and Japan · 2026-01-01 09:00:00 – 09:01:21 (UTC+9)

The first column is milliseconds. If the panel is blank, check the display time zone and the fixed
range. For a live chart, choose a rolling range and limit the SQL to that range as well.

## Read the result from an app {#api}

Create a `mobility` folder in the [web UI](/neo/getting-started/webui/).
Save [api.tql](/assets/examples/mobility/api.tql) as `mobility/api.tql`.
`N` counts rows and `METRIC` gives Trip distance (m).

```js
SQL("SELECT COUNT(*) AS N, MAX(ODO_M) - MIN(ODO_M) AS METRIC FROM RT_TRIP WHERE NAME = 'VAN_01'")
JSON()
```

Run [client.py](/assets/examples/mobility/client.py) with `NEO_TOKEN` set.
It uses `http://127.0.0.1:5654` by default. Set `NEO_URL` to change servers.
Check the token and permissions on authentication errors and the saved path on a 404.

```bash
python3 client.py
# 9 550
```

## Record and stop periodic checks {#timer}

1. Save [summary.tql](/assets/examples/mobility/summary.tql) as `mobility/summary.tql` and run it once
   by hand.

```js
SQL("SELECT COUNT(*) AS N, MAX(ODO_M) - MIN(ODO_M) AS METRIC FROM RT_TRIP WHERE NAME = 'VAN_01'")
SQL("INSERT INTO RT_TRIP_CHECK VALUES (NOW, ?, ?)", value(0), value(1))
```

2. Check [history.sql](/assets/examples/mobility/history.sql) for `SAMPLES=9` and `METRIC=550`.
   `RUN_AT` is the execution time.
3. For periodic checks, create a [timer](/neo/timer/) with ID `check_mobility`, schedule `@every 1m`
   and file `mobility/summary.tql`. **Leave auto-start off** and start it manually.
4. After two intervals, check run times with the query below and **stop** the timer.
   Confirm that no row appears in the next minute, then remove only your test timer.

```sql
SELECT RUN_AT, SAMPLES, METRIC FROM RT_TRIP_CHECK ORDER BY RUN_AT DESC LIMIT 3;
```

Each check rereads the complete sample, so repeated values are expected.
The records remain after stopping. Define a query window and a retention period before using live data.

[Related showcase](/neo/showcases/driver_behavior/) · [More exercises](/neo/cookbook/)
