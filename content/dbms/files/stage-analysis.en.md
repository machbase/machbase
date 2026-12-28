---
type: dbms
title: "Build a sensor report with a stage"
weight: 30
toc: true
description: "Read three CSV rows and verify the two averages in a Parquet report."
nextstep: query
---

{{< dbms_since "v9.0.0" >}} Standard Edition

Run as B after [steps 1–3 of the backup exercise](/dbms/stage/backup/#prepare). You need READ on DATA and both WRITE and READ on REPORTS to save and check the file.

## Check the input {#inspect}

```sql
SHOW STAGES;
SELECT RELATIVE_PATH FROM '@SYS.DATA/2026/';
```

The directory returns a listing. Include `sensor.csv` to read the rows inside the file. Use the header for column names and read VALUE as a double.

## Query, aggregate, export and verify {#report}

[08-analyze.sql](/assets/dbms/stage/08-analyze.sql)

```sql
SELECT NAME, VALUE
FROM READ('@SYS.DATA/2026/sensor.csv', 'header=true', 'type.VALUE=DOUBLE')
ORDER BY NAME, VALUE;

COPY (
    SELECT NAME, AVG(VALUE) AS AVG_VALUE
    FROM READ('@SYS.DATA/2026/sensor.csv',
              'header=true', 'type.VALUE=DOUBLE')
    GROUP BY NAME
) TO FILE '@SYS.REPORTS/avg.parquet' FORMAT PARQUET;

SELECT * FROM READ('@SYS.REPORTS/avg.parquet') ORDER BY NAME;
```

| NAME | Input values | AVG_VALUE |
|---|---|---:|
| M1 | (21.5 + 22.5) / 2 | 22.0 |
| M2 | 25.0 | 25.0 |

Expect three rows from the first query and two from the last. If `avg.parquet` exists, use `avg-02.parquet` in both the export and the final query.

[Clean up the working directory](/dbms/stage/backup/#cleanup) · [Convert formats](/dbms/files/export/conversion/)
