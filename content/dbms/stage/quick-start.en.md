---
type: dbms
title: "Your first stage"
weight: 10
toc: true
description: "Share a three-row CSV and export two sensor averages to Parquet. Optionally keep a copy in a TAG table."
nextstep: stage/manage
aliases:
  - /dbms/files/stage/quick-start/
---

{{< dbms_since "v9.0.0" >}} Standard Edition

{{< dbms-path "Exercise" "SYS shares files" "ANALYST queries" "M1 · 22.0 / M2 · 25.0" "Save avg.parquet" >}}

Connect as SYS and as an existing user named ANALYST in the same logical database. Start in a
practice database where the example names are unused. Each download contains the SQL shown for that
step.

## 1. Prepare the source on the server {#prepare}

Have the server administrator place [part-01.csv](/assets/dbms/stage/part-01.csv) on the
**database server**. Create both directories in advance and check the server process permissions. If
you use different paths, change just the two `LOCATION` values in step 2.

| Server path | Preparation |
|---|---|
| `/data/factory/plc` | Place `part-01.csv` here. Allow listing and reading. |
| `/data/reports` | Allow file creation and reading in this empty directory. |

```csv
NAME,TIME,VALUE
M1,2026-12-20T00:00:00.123456789Z,21.5
M1,2026-12-20T00:01:00.000000001Z,22.5
M2,2026-12-20T00:00:00Z,25.0
```

## 2. Share both locations as SYS {#register}

> **Deletion risk.** With `WRITE` alone, a user who knows a file path can delete it. `ROLLBACK` cannot undo file changes.

[01-register.sql](/assets/dbms/stage/01-register.sql) · SYS

```sql
CREATE STAGE PLC_DATA LOCATION '/data/factory/plc' READ ONLY;
CREATE STAGE REPORTS LOCATION '/data/reports' READ WRITE;
GRANT READ ON STAGE PLC_DATA TO ANALYST;
GRANT READ, WRITE ON STAGE REPORTS TO ANALYST;
```

Keep the input read-only. Grant both privileges on REPORTS so the analyst can read back the new report.

## 3. Inspect the files as ANALYST {#read}

[02-read.sql](/assets/dbms/stage/02-read.sql) · ANALYST

```sql
SHOW STAGES;
DESC STAGE SYS.PLC_DATA;
LIST STAGE SYS.PLC_DATA PREFIX 'part-' LIMIT 100;
SELECT RELATIVE_PATH, ENTRY_TYPE FROM '@SYS.PLC_DATA/' ORDER BY RELATIVE_PATH;
```

`LIST STAGE` considers matching files at all depths. The final `SELECT` shows one level including
directories. The `ENTRY_TYPE` of `part-01.csv` is `FILE`.
[Compare listings](/dbms/stage/listing/#browse)

Check these columns in `SHOW STAGES`. A grantee cannot see `LOCATION` or `PROFILE` in `DESC`. If `machsql -f`
omits the LIST output, look for `part-01.csv` under `RELATIVE_PATH` in the final SELECT.

| OWNER_NAME | NAME | ACCESS_MODE | CAN_READ | CAN_WRITE |
|---|---|---|---:|---:|
| SYS | PLC_DATA | READ ONLY | 1 | 0 |
| SYS | REPORTS | READ WRITE | 1 | 1 |

```sql
SELECT COLUMN_NAME, SQL_TYPE
FROM READ('@SYS.PLC_DATA/part-01.csv',
          'header=true', 'mode=inspect', 'view=columns')
ORDER BY COLUMN_ORDINAL;

SELECT * FROM READ('@SYS.PLC_DATA/part-01.csv', 'header=true') LIMIT 10;
```

With `header=true` the first line supplies the column names. The sample yields VARCHAR for `NAME`,
DATETIME for `TIME` and DOUBLE for `VALUE`. The second query returns three rows.

```sql
SELECT NAME, COUNT(*) AS N, AVG(VALUE) AS AVG_VALUE
FROM READ('@SYS.PLC_DATA/part-01.csv',
          'header=true', 'type.VALUE=DOUBLE')
GROUP BY NAME
ORDER BY NAME;
```

| NAME | N | AVG_VALUE |
|---|---:|---:|
| M1 | 2 | 22.0 |
| M2 | 1 | 25.0 |

The average of 21.5 and 22.5 for M1 is 22.0. **For a report only, skip to [step 5](#export).**

## 4. Optional · Keep the raw rows in a TAG table {#load}

ANALYST needs permission to create a table. [03-validate.sql](/assets/dbms/stage/03-validate.sql)
creates an empty table and validates the input by column name. Create the table only once.

```sql
CREATE TAG TABLE PLC_HISTORY (
    NAME VARCHAR(80) PRIMARY KEY,
    TIME DATETIME BASETIME,
    VALUE DOUBLE SUMMARIZED
);

VALIDATE COPY PLC_HISTORY FROM FILE '@SYS.PLC_DATA/part-01.csv'
FORMAT CSV WITH (
    'header=true', 'auto_detect=false',
    'type.NAME=VARCHAR', 'type.TIME=DATETIME', 'type.VALUE=DOUBLE'
) BY NAME;

SELECT STATUS, APPLY_STATUS, VALID_ROWS, READ_REJECTED,
       TARGET_REJECTED, INSERTED_ROWS
FROM V$INSERT_RESULT;
```

| Column | Value | Meaning |
|---|---|---|
| `STATUS` | `VALID` | Validation passed |
| `APPLY_STATUS` | `NOT_APPLIED` | Validation only |
| `VALID_ROWS` | 3 | Valid rows |
| `READ_REJECTED` | 0 | Rows rejected while reading |
| `TARGET_REJECTED` | 0 | Rows rejected by the target |
| `INSERTED_ROWS` | 0 | Rows inserted |

Validation inserts zero rows. If any rows were rejected, use the **same connection** to find the
reason, then [correct the input and validate again](/dbms/ingestion/validate-load/).

```sql
SELECT ERROR_STAGE, SELECT_ROW, REASON FROM V$INSERT_ERRORS ORDER BY ERROR_NO;
```

Once validation succeeds, run [04-load.sql](/assets/dbms/stage/04-load.sql) **once**. The load
checks the source and permissions again. Loading the same file twice can duplicate rows or cause key
conflicts.

```sql
COPY PLC_HISTORY FROM FILE '@SYS.PLC_DATA/part-01.csv'
FORMAT CSV WITH (
    'header=true', 'auto_detect=false',
    'type.NAME=VARCHAR', 'type.TIME=DATETIME', 'type.VALUE=DOUBLE'
) BY NAME;

EXEC TABLE_FLUSH(PLC_HISTORY);
SELECT NAME, TO_TIMESTAMP(TIME) AS NS, VALUE
FROM PLC_HISTORY ORDER BY NAME, TIME;
```

| NAME | NS | VALUE |
|---|---:|---:|
| M1 | 1797724800123456789 | 21.5 |
| M1 | 1797724860000000001 | 22.5 |
| M2 | 1797724800000000000 | 25.0 |

The final 1 in the second M1 timestamp preserves the one nanosecond after the minute boundary.

## 5. Export and read back the averages {#export}

[05-export.sql](/assets/dbms/stage/05-export.sql) · ANALYST

```sql
COPY (
    SELECT NAME, AVG(VALUE) AS AVG_VALUE
    FROM READ('@SYS.PLC_DATA/part-01.csv',
              'header=true', 'type.VALUE=DOUBLE')
    GROUP BY NAME
) TO FILE '@SYS.REPORTS/avg.parquet' FORMAT PARQUET;

SELECT * FROM READ('@SYS.REPORTS/avg.parquet') ORDER BY NAME;
```

Expect two rows in `/data/reports/avg.parquet`, M1 at 22.0 and M2 at 25.0. The server preserves
existing files. Use the same new name in both paths when repeating the exercise.

For a build without Parquet, use `@SYS.REPORTS/avg.csv` for both paths and choose `FORMAT CSV`.

## 6. Advanced · Undo or commit a load {#transaction}

Stay in the same ANALYST session. The three timestamps in `part-01.csv` are unique, so TIME works as
the primary key here. Choose another key if sensors can record at the same instant.

```sql
CREATE TRANSACTION TABLE PLC_TX (
    TIME DATETIME PRIMARY KEY, NAME VARCHAR(80), VALUE DOUBLE
);

BEGIN;
SAVEPOINT before_copy;
VALIDATE COPY PLC_TX FROM FILE '@SYS.PLC_DATA/part-01.csv'
FORMAT CSV WITH (
    'header=true', 'auto_detect=false',
    'type.NAME=VARCHAR', 'type.TIME=DATETIME', 'type.VALUE=DOUBLE'
) BY NAME;
SELECT COUNT(*) FROM PLC_TX;
```

The count is zero after validation. The next two statements load three rows and show them in this session.

```sql
COPY PLC_TX FROM FILE '@SYS.PLC_DATA/part-01.csv'
FORMAT CSV WITH (
    'header=true', 'auto_detect=false',
    'type.NAME=VARCHAR', 'type.TIME=DATETIME', 'type.VALUE=DOUBLE'
) BY NAME;
SELECT NAME, TO_TIMESTAMP(TIME) AS NS, VALUE FROM PLC_TX ORDER BY TIME;
```

| Desired result | Next statement |
|---|---|
| Publish all three rows to other sessions | `COMMIT;` |
| Undo just the load and verify zero rows | `ROLLBACK TO SAVEPOINT before_copy;` then `SELECT COUNT(*) FROM PLC_TX;` |
| Undo the whole transaction | `ROLLBACK;` |

After rolling back to the savepoint, end the transaction with `ROLLBACK;`. By default, a primary key
or UNIQUE violation undoes earlier rows from that COPY. You can also roll back valid rows loaded
with `ON ERROR IGNORE` before committing. Avoid DDL that implicitly commits while you inspect the
data.

## 7. Clean up {#cleanup}

Keep both stages for the [multiple-file exercise](/dbms/stage/listing/#pages). When you finish, have
SYS drop **only the stages created for this exercise**.

```sql
DROP STAGE IF EXISTS REPORTS;
DROP STAGE IF EXISTS PLC_DATA;
```

The CSV, report and any `PLC_HISTORY` or `PLC_TX` tables remain. Their owners can remove these
separately when no longer needed.
