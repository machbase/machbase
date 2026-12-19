---
toc: true
title: "Replay two robot arm cycles"
weight: 6
domain: "robotics"
description: "Align joint signals and replay two robot cycles."
linkTitle: "Robotics & physical AI"
---

**Which step changed on the second robot cycle?** Replay two four-second cycles.
Joint angles J1 and J2 (°), angular velocity (°/s) and torque (N·m) arrive every second.
Force (N) arrives twice per second. Keep the cycle and step IDs so matching motions can be compared.

[Robotics & physical AI ZIP](/assets/examples/robotics.zip) ·
[sample.csv](/assets/examples/robotics/sample.csv) ·
[sample.json](/assets/examples/robotics/sample.json) ·
[preview.dsh](/assets/examples/robotics/preview.dsh) ·
[dashboard.dsh](/assets/examples/robotics/dashboard.dsh)

If your browser displays a file as text, extract the ZIP instead. All sample times are on 2026-01-01 UTC.

## Explore the sample {#sample}

{{< sector-lab >}}

Play the sequence and compare seconds 2 and 6. At step 2 J1 changes from 60° to 85°.
Switch to J2 to see 50° and 65°. Torque doubles from 3 to 6 N·m.
The drawing uses a planar arm with relative joint angles.

## Open the preview in Neo {#open}

1. [Install and start Neo](/neo/getting-started/) and sign in to the [web UI](/neo/getting-started/webui/).
2. In a new tab choose **Open a file** and select
   [preview.dsh](/assets/examples/robotics/preview.dsh). The fixed values in
   [preview.sql](/assets/examples/robotics/preview.sql) work without a table.
3. Hover over the line to check the reading. Refreshing the preview repeats the same data.

![J1 over two cycles with an 85° peak in the second](/images/examples/robotics.png)

## Load the sample into a table {#load}

In `RT_ARM`, `NAME` identifies `ARM_01`, `TIME` is the observation time and `VALUE` is joint j1 angle (°).

The script creates `RT_ARM`, `RT_FORCE`, `RT_POSE`, `RT_ARM_CHECK`.
Only the Neo automation exercise uses `RT_ARM_CHECK`.

**Choose one input path.** If you loaded this database earlier, [check the result](#verify).

- **SQL tab only** — Run the complete [setup.sql](/assets/examples/robotics/setup.sql) once in an
  empty practice database, then [verify](#verify).
- **HTTP or MQTT** — Run only [schema.sql](/assets/examples/robotics/schema.sql) in an empty practice
  database, then choose one of the three commands below. The file also prepares any related records.

Set `NEO_TOKEN` to a [token](/neo/security/) for your local server.
Run Bash in the extracted exercise folder. Check HTTP `success` and the row count.
On error, inspect stored rows before retrying.

### HTTP · CSV with a header, milliseconds {#csv}

[sample.csv](/assets/examples/robotics/sample.csv)

```bash
curl -fsS -H "Authorization: Bearer $NEO_TOKEN" \
  -H "Content-Type: text/csv" --data-binary @sample.csv \
  "http://127.0.0.1:5654/db/write/RT_ARM?timeformat=ms&header=skip"
```

### HTTP · JSON with explicit columns, milliseconds {#json}

[sample.json](/assets/examples/robotics/sample.json)

```bash
curl -fsS -H "Authorization: Bearer $NEO_TOKEN" \
  -H "Content-Type: application/json" --data-binary @sample.json \
  "http://127.0.0.1:5654/db/write/RT_ARM?timeformat=ms"
```

### MQTT · Headerless CSV, nanoseconds {#mqtt}

[mqtt.csv](/assets/examples/robotics/mqtt.csv) · Supply the token as the `mosquitto_pub` username.
Verify delivery in the table after publishing.

```bash
mosquitto_pub -h 127.0.0.1 -p 5653 -u "$NEO_TOKEN" \
  -t db/write/RT_ARM:csv -q 1 -f mqtt.csv
```

### Check the stored values {#verify}

Run [verify.sql](/assets/examples/robotics/verify.sql) for `ARM_01`. Expect **8 rows**.
Check that **6** is the result for Peak torque (N·m).

```sql
SELECT COUNT(*) AS N, MAX(TORQUE_NM) AS METRIC FROM RT_ARM WHERE NAME = 'ARM_01';
```

If data has yet to appear, run `EXEC TABLE_FLUSH(RT_ARM);` and query again.
If the count is too high, check for repeated loads and retry in a fresh practice database using one method.

## Compare a threshold in TQL and JSH {#process}

Run [process.tql](/assets/examples/robotics/process.tql) in a [TQL](/neo/tql/) tab.
The CSV contains time (ns) and value for **1** readings at or above **70 °**.

```js
SQL("SELECT TO_TIMESTAMP(TIME), VALUE FROM RT_ARM WHERE NAME = 'ARM_01' ORDER BY TIME")
FILTER(value(1) >= 70)
CSV()
```

Use [JSH](/neo/jsh/) to test the same rule on the array in
[example.js](/assets/examples/robotics/example.js). This script runs independently of the database.
Change the threshold in both files and compare counts.

```js
const values = [0, 30, 60, 20, 0, 30, 85, 20];
const matches = values.filter(v => v >= 70);
console.println(JSON.stringify({ count: matches.length, peak: Math.max(...values) }));
```

```bash
machbase-neo jsh -C @./example.js
```

```json
{"count": 1, "peak": 85}
```

## Analyze the stored data {#analyze}

After comparing the cycles, run [training.tql](/assets/examples/robotics/training.tql) for eight CSV
rows in this order — time (ns), cycle, step, J1, J2, torque and force.
Keep whole cycles together when splitting training and evaluation sets.

[analysis.sql](/assets/examples/robotics/analysis.sql) ·
[detail.sql](/assets/examples/robotics/detail.sql) ·
[Align force and joint readings · DBMS](/dbms/cookbook/robotics/#analyze)

## Chart the stored values {#dashboard}

Open [dashboard.dsh](/assets/examples/robotics/dashboard.dsh) in a new tab and compare it with the
preview. It reads joint j1 angle from `RT_ARM`. To build it yourself, use
**Dashboard → + → Line → Series → Switch to typing**, paste
[dashboard.sql](/assets/examples/robotics/dashboard.sql) and choose **Apply → Save**.

```sql
SELECT TO_TIMESTAMP(TIME) / 1000000 AS TS_MS, VALUE AS READING
FROM RT_ARM WHERE NAME = 'ARM_01' ORDER BY TIME;
```

**TIME** · 2026-01-01 00:00:00 – 00:00:08 UTC

Korea and Japan · 2026-01-01 09:00:00 – 09:00:08 (UTC+9)

The first column is milliseconds. If the panel is blank, check the display time zone and the fixed
range. For a live chart, choose a rolling range and limit the SQL to that range as well.

## Read the result from an app {#api}

Create a `robotics` folder in the [web UI](/neo/getting-started/webui/).
Save [api.tql](/assets/examples/robotics/api.tql) as `robotics/api.tql`.
`N` counts rows and `METRIC` gives Peak torque (N·m).

```js
SQL("SELECT COUNT(*) AS N, MAX(TORQUE_NM) AS METRIC FROM RT_ARM WHERE NAME = 'ARM_01'")
JSON()
```

Run [client.py](/assets/examples/robotics/client.py) with `NEO_TOKEN` set.
It uses `http://127.0.0.1:5654` by default. Set `NEO_URL` to change servers.
Check the token and permissions on authentication errors and the saved path on a 404.

```bash
python3 client.py
# 8 6
```

## Record and stop periodic checks {#timer}

1. Save [summary.tql](/assets/examples/robotics/summary.tql) as `robotics/summary.tql` and run it once
   by hand.

```js
SQL("SELECT COUNT(*) AS N, MAX(TORQUE_NM) AS METRIC FROM RT_ARM WHERE NAME = 'ARM_01'")
SQL("INSERT INTO RT_ARM_CHECK VALUES (NOW, ?, ?)", value(0), value(1))
```

2. Check [history.sql](/assets/examples/robotics/history.sql) for `SAMPLES=8` and `METRIC=6`.
   `RUN_AT` is the execution time.
3. For periodic checks, create a [timer](/neo/timer/) with ID `check_robotics`, schedule `@every 1m`
   and file `robotics/summary.tql`. **Leave auto-start off** and start it manually.
4. After two intervals, check run times with the query below and **stop** the timer.
   Confirm that no row appears in the next minute, then remove only your test timer.

```sql
SELECT RUN_AT, SAMPLES, METRIC FROM RT_ARM_CHECK ORDER BY RUN_AT DESC LIMIT 3;
```

Each check rereads the complete sample, so repeated values are expected.
The records remain after stopping. Define a query window and a retention period before using live data.

[Related showcase](/neo/showcases/robot_arm_digital_twin/) · [More exercises](/neo/cookbook/)
