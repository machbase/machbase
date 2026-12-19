---
type: dbms
title: Export per-device aggregates and raw readings
weight: 90
toc: true
description: Save device averages to Parquet, join them to the three original rows, and export the result as CSV for analysis.
nextstep: files/export/conversion
aliases:
  - /dbms/dfe/table-export/
  - /dbms-9.0/dfe/table-export/
---

{{< dbms_since "v9.0.0" >}}

[Getting started](/dbms/files/export/getting-started/) · [05-table-export.sql](/assets/dbms-9.0/dfe/sql/05-table-export.sql)

Use a test database where you can create tables. Load the three rows in `events.csv` into a new
VOLATILE table. FROM_TIMESTAMP converts epoch nanoseconds to DATETIME.

`dfe_events` is a VOLATILE table. If the server has restarted, check whether the data has been
reloaded. The SQL shown here and the script above create the same objects and files, so use only
one approach.

{{< dbms-path "Join readings to aggregates" "events.csv" "dfe_events · 3 rows" "summary.parquet · 2 rows" "compared.csv · 3 rows" >}}

```csv
device_id,t_ns,reading
A,1700000000000000000,10
A,1700000001000000000,20
B,1700000002000000000,0
```

```sql
CREATE VOLATILE TABLE dfe_events (
    device_id VARCHAR(20), ts DATETIME, reading DOUBLE
);

INSERT INTO dfe_events
SELECT device_id, FROM_TIMESTAMP(t_ns), reading
FROM READ('/srv/export/events.csv', 'format=csv', 'header=true',
          'type.device_id=VARCHAR', 'type.t_ns=LONG', 'type.reading=DOUBLE');
```

## Export aggregates by device {#export-aggregates-by-device}

```sql
COPY (
    SELECT device_id, COUNT(*) AS samples, MIN(reading) AS min_v,
           MAX(reading) AS max_v, AVG(reading) AS avg_v
    FROM dfe_events GROUP BY device_id ORDER BY device_id
)
TO FILE '/srv/export/summary.parquet'
FORMAT PARQUET;
```

Store one row per device. The zero from B counts as a reading.

| device_id | samples | min_v | max_v | avg_v |
|---|---:|---:|---:|---:|
| A | 2 | 10 | 20 | 15 |
| B | 1 | 0 | 0 | 0 |

## Extract data for a device and time range {#extract-data-for-a-device-and-time-range}

```sql
COPY (
    SELECT ts, reading AS temperature FROM dfe_events
    WHERE device_id = 'A' AND ts >= FROM_TIMESTAMP(1700000000000000000)
      AND ts < FROM_TIMESTAMP(1700000002000000000) ORDER BY ts
)
TO FILE '/srv/export/device-a.npy'
FORMAT NPY;
```

`device-a.npy` contains the two readings 10 and 20 from A. Include the start and exclude the end
to avoid overlap between adjacent ranges. For a TAG table, use the tag name and base time column
in the same conditions.

## Join readings with the average for each device {#join-readings-with-the-average-for-each-device}

```sql
COPY (
    SELECT e.ts, e.device_id, e.reading, s.avg_v
    FROM dfe_events e JOIN READ('/srv/export/summary.parquet', 'format=parquet') s
    ON e.device_id = s.device_id ORDER BY e.ts
)
TO FILE '/srv/export/compared.csv'
FORMAT CSV;
```

`compared.csv` retains all three original observations. Each device matches one summary, so both
rows for A show the mean of 15. Check the summary key first. If the same device occurs twice in
the file being joined, the join can multiply the reading rows.

| device_id | reading | avg_v |
|---|---:|---:|
| A | 10 | 15 |
| A | 20 | 15 |
| B | 0 | 0 |

[Write objects to S3](/dbms/files/export/s3/) · [HTTPS PUT](/dbms/files/export/https/)

## Export the entire table {#export-the-entire-table}

```sql
COPY (SELECT * FROM dfe_events ORDER BY ts)
TO FILE '/srv/export/all.csv' FORMAT CSV;
```

## Export one tag to HDF5 {#export-one-tag-to-hdf5}

Create a separate TAG table. Only one observation for A is saved.

```sql
CREATE TAG TABLE dfe_sensor (
    name VARCHAR(40) PRIMARY KEY, time DATETIME BASETIME, value DOUBLE SUMMARIZED
);
INSERT INTO dfe_sensor VALUES ('A', FROM_TIMESTAMP(1700000000000000000), 10);
INSERT INTO dfe_sensor VALUES ('B', FROM_TIMESTAMP(1700000001000000000), 20);
COPY (SELECT name, time, value FROM dfe_sensor WHERE name = 'A' ORDER BY time)
TO FILE '/srv/export/tag-a.h5' FORMAT HDF5;
```

Keep `dfe_events` for the remote storage exercises. When all exercises are complete, use `DROP TABLE dfe_sensor`
and `DROP TABLE dfe_events` to remove only the test tables you created.
