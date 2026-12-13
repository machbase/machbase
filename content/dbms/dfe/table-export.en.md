---
type: docs
title: '13.9 Exporting table data and aggregates'
weight: 90
toc: true
aliases:
  - /dbms-8.9/dfe/table-export/
---

{{< dbms_since "v8.9.0" >}}

[13.1 Getting started](../getting-started/) · [05-table-export.sql](/assets/dbms-8.9/dfe/sql/05-table-export.sql)

Use a test DB with permission to create tables. Load the three rows from `events.csv` into a new
VOLATILE table. FROM_TIMESTAMP converts epoch nanoseconds to DATETIME.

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

## Summarize by device

```sql
COPY (
    SELECT device_id, COUNT(*) AS samples, MIN(reading) AS min_v,
           MAX(reading) AS max_v, AVG(reading) AS avg_v
    FROM dfe_events GROUP BY device_id ORDER BY device_id
)
TO FILE '/srv/export/summary.parquet'
FORMAT PARQUET;
```

Two groups are saved. A has two samples averaging 15. B has a single zero.

## Select one device and time range

```sql
COPY (
    SELECT ts, reading AS temperature FROM dfe_events
    WHERE device_id = 'A' AND ts >= FROM_TIMESTAMP(1700000000000000000)
      AND ts < FROM_TIMESTAMP(1700000002000000000) ORDER BY ts
)
TO FILE '/srv/export/device-a.npy'
FORMAT NPY;
```

Include the start and exclude the end to avoid overlap across exports. For a TAG table use its tag
name and base time columns in the same predicates.

## Join readings with their group average

```sql
COPY (
    SELECT e.ts, e.device_id, e.reading, s.avg_v
    FROM dfe_events e JOIN READ('/srv/export/summary.parquet', 'format=parquet') s
    ON e.device_id = s.device_id ORDER BY e.ts
)
TO FILE '/srv/export/compared.csv'
FORMAT CSV;
```

The CSV contains three rows with each measurement and its device average.

[13.6 Saving objects to S3](../s3/) · [13.7 HTTPS PUT](../https/)

## Export the entire table

```sql
COPY (SELECT * FROM dfe_events ORDER BY ts)
TO FILE '/srv/export/all.csv' FORMAT CSV;
```

## Export one tag to HDF5

The next example creates a separate TAG table. Only the single measurement for A is saved.

```sql
CREATE TAG TABLE dfe_sensor (
    name VARCHAR(40) PRIMARY KEY, time DATETIME BASETIME, value DOUBLE SUMMARIZED
);
INSERT INTO dfe_sensor VALUES ('A', FROM_TIMESTAMP(1700000000000000000), 10);
INSERT INTO dfe_sensor VALUES ('B', FROM_TIMESTAMP(1700000001000000000), 20);
COPY (SELECT name, time, value FROM dfe_sensor WHERE name = 'A' ORDER BY time)
TO FILE '/srv/export/tag-a.h5' FORMAT HDF5;
```

Keep `dfe_events` for the remote examples. After all exercises, drop only your test tables with
`DROP TABLE dfe_sensor` and `DROP TABLE dfe_events`.
