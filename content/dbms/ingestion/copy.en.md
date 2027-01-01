---
type: dbms
toc: true
title: Load a file directly into a table
weight: 30
description: Use COPY FROM FILE to bring columns from a server-side file into a table without transforming them.
---

[Transfer and load a local file](/dbms/stage/transfer/#load) · PUT saves a file. Use VALIDATE COPY and then COPY FROM FILE to insert rows.

{{< dbms_since "v9.0.0" >}} Standard

## Which machine holds the file? {#which-machine-holds-the-file}

| Method | Where the file is read | Result |
|---|---|---|
| READ | Database server | Returns a SQL result |
| COPY FROM FILE | Database server | Adds rows to the target table |
| machloader | Machine running the command | Sends rows to the connected server |
| COPY TO FILE | The database server accesses the destination | Saves query results to a file |

If a file is on your development machine, make sure it also exists at the specified path on the server. Machbase checks [directory and remote access permissions](/dbms/files/read/operations/) separately from SQL table privileges.

## Load from a shared location {#stage-input}

For a shared file, specify the [stage and relative path](/dbms/stage/#path). This example uses the [PLC_HISTORY practice table](/dbms/stage/quick-start/#load). Skip it if you already loaded the three rows.

```sql
COPY PLC_HISTORY FROM FILE '@SYS.PLC_DATA/part-01.csv'
FORMAT CSV WITH ('header=true', 'auto_detect=false',
                 'type.NAME=VARCHAR', 'type.TIME=DATETIME',
                 'type.VALUE=DOUBLE') BY NAME;
```

The destination LOG, TAG, VOLATILE, LOOKUP or TRANSACTION table determines column types and constraints. [Review a TRANSACTION load before committing](/dbms/stage/quick-start/#transaction)

## Map columns by header {#map-columns-by-header}

A file starts with `humidity,temperature`, but the table has temperature first. Loading by position could store 65% humidity as 65°C. Both fields are numeric, so the mistake may not trigger an error.

Put the [sample file](/assets/dbms/start/weather.csv) at `/srv/dfq/weather.csv` on the server.

```sql
CREATE LOG TABLE V2_WEATHER (temperature DOUBLE, humidity DOUBLE);
VALIDATE COPY V2_WEATHER
FROM FILE '/srv/dfq/weather.csv'
FORMAT CSV WITH ('header=true') BY NAME;
```

Check for `VALID_ROWS=1` and `REJECTED_ROWS=0`. Validation leaves the table untouched. Use the following statements to load the row and check the result.

```sql
COPY V2_WEATHER FROM FILE '/srv/dfq/weather.csv'
FORMAT CSV WITH ('header=true') BY NAME;
SELECT temperature, humidity FROM V2_WEATHER;
```

| temperature | humidity |
|---:|---:|
| 23 | 65 |

For a file without a header, list the target columns in file order. You cannot combine `BY NAME` with a target column list. When finished, drop only the table you created.

```sql
DROP TABLE V2_WEATHER;
```

[File load syntax diagram](/dbms/sql/syntax/copy-syntax/#copy-from) · [Multiple inputs](/dbms/files/read/multiple-files/)

## STAGE → TRANSACTION {#stage-load}

[Validate a shared file](/dbms/stage/internal/#load) using `@REPORTS/part-01.csv`. For the private original, use `@~/archive/part-01.csv` in both validation and load statements. Check that the target is empty before COPY.
