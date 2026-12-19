---
title: "Collect data over HTTP, MQTT or a bridge"
linkTitle: "Collect and connect"
weight: 30
toc: true
---

Check column order and timestamp units first. Choose a dataset to load using HTTP CSV, HTTP JSON or MQTT.

{{< sector-links "load" >}}

## Worked example · Pump vibration {#pump}

Load a file and a live message into the same table. For a web-only exercise, use the setup SQL in [Storage and SQL](/neo/storage/) instead.

| Data source | Method | First check |
|---|---|---|
| CSV on a gateway | [HTTP writes](/neo/api-http/write/) | Success and inserted row count |
| Device messages | [MQTT](/neo/api-mqtt/write/) | Topic, tag and latest measurement time |
| Existing broker or database | [Bridge](/neo/bridges/) | Connection and subscription topic or query |

## Prepare an empty table {#prepare}

Run this once in the [web UI](/neo/getting-started/webui/) SQL tab. If the name is taken, use a separate test database.
Issue a test token under [API security](/neo/security/) and set the `NEO_TOKEN` environment variable in your terminal.
These Bash examples use a local server on the same machine.

[Download the table definition](/assets/industrial/pump-create.sql)

```sql
CREATE TAG TABLE EDGE_PUMP (
    NAME VARCHAR(40) PRIMARY KEY,
    TIME DATETIME BASETIME,
    VALUE DOUBLE SUMMARIZED
);
```

## Write eight rows over HTTP {#http}

Save the [CSV file](/assets/industrial/pump.csv) as `pump.csv` and run this command in that directory.
The first row is a header. The timestamp `1767225600000` is in milliseconds. Use `header=skip` and `timeformat=ms`.

```bash
curl -fsS -H "Authorization: Bearer $NEO_TOKEN" \
  -H "Content-Type: text/csv" --data-binary @pump.csv \
  "http://127.0.0.1:5654/db/write/EDGE_PUMP?timeformat=ms&header=skip"
```

Check that `success` is true and eight rows were inserted. An error can occur after some rows have been stored.
Run the check below before resending a file.

## Send one reading from a second pump over MQTT {#mqtt}

Install `mosquitto_pub`. With default token authentication, supply the token as the username.
This CSV topic expects **nanoseconds** without a header. Convert the 13-digit HTTP timestamp before publishing.

```bash
mosquitto_pub -h 127.0.0.1 -p 5653 -u "$NEO_TOKEN" \
  -t db/write/EDGE_PUMP:csv -m 'PUMP_08,1767225600000000000,2.1'
```

```sql
EXEC TABLE_FLUSH(EDGE_PUMP);
SELECT NAME, COUNT(*) AS N, MAX(VALUE) AS PEAK
FROM EDGE_PUMP GROUP BY NAME ORDER BY NAME;
```

Expect eight rows with a peak of 7.8 for `PUMP_07` and one row with 2.1 for `PUMP_08`.
If you skip MQTT, only the first tag appears. For an existing broker, configure an [MQTT bridge](/neo/bridges/mqtt/)
and choose the topic and destination in [subscriber settings](/neo/bridges/grance/).
Avoid collecting one topic through both paths.

[Filter readings](/neo/processing/) · [Bulk import](/neo/import-export/) · [Time zones](/neo/options/tz/)
