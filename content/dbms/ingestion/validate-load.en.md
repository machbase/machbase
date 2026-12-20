---
type: dbms
title: Validate before loading and retry rejected rows
weight: 60
toc: true
description: Of five input rows, store two first, correct two more, and leave out one duplicate.
aliases:
  - /dbms/dfq/validate-load/
---

{{< dbms_since "v9.0.0" >}}

For shared files, check `V$INSERT_RESULT` and `V$INSERT_ERRORS` on the same connection immediately after `VALIDATE COPY`. Compare valid and inserted rows in the [three-row stage exercise](/dbms/files/stage/quick-start/#load).

Select validation and then loading in the example below. The same input file produces different write counts.

{{< dbms-lab "validate" "Compare row counts at each error stage" >}}

> Use one connection throughout the exercise. Reading `V$INSERT_ERRORS` from a different connection will not show the errors from this validation.
> Finish the diagnostic queries in the same session. Separate `machsql -f` calls open separate sessions.

Use one connection to an empty practice schema. Put the CSV files where the server can read them and replace `/srv/dfq/` with that directory. Validation requires file read access and INSERT permission on the target.

[sensors.csv](/assets/dbms-9.0/dfq/validation/sensors.csv) · [sensors-fixed.csv](/assets/dbms-9.0/dfq/validation/sensors-fixed.csv) · [validate.sql](/assets/dbms-9.0/dfq/validation/validate.sql) · [load.sql](/assets/dbms-9.0/dfq/validation/load.sql)

## 1. Prepare the input {#prepare}

If you have already checked the file in [Find CSV errors](/dbms/cookbook/validate-csv/), skip steps 1–3 and go to [step 4](#load) on the same connection.

For a first run, use `validate.sql` to create the practice table and check the data. Run `load.sql` one statement at a time from step 4. The scripts contain the same SQL as the instructions below, so execute each step only once.

```csv
label,id
ok,1
longer,2
abc,bad
ok,1
z,3
```

The file lists LABEL before ID. The table puts ID first. Match the header with `BY NAME`. Declare ID as LONG because automatic inference may treat the column as text after reading `bad`.

```sql
CREATE TRANSACTION TABLE ZZ_SENSOR (
    ID LONG PRIMARY KEY,
    LABEL VARCHAR(4)
);
```

## 2. Validate without writing data {#validate}

```sql
VALIDATE COPY ZZ_SENSOR
FROM FILE '/srv/dfq/sensors.csv'
FORMAT CSV
WITH ('header=true', 'auto_detect=false',
      'type.id=LONG', 'type.label=VARCHAR')
BY NAME;

SELECT COUNT(*) FROM ZZ_SENSOR;
```

Check the following fields in the one-row validation result. The target table still has no rows.

| STATUS | APPLY_STATUS | READ_REJECTED | SELECT_ROWS | TARGET_REJECTED | VALID_ROWS | REJECTED_ROWS | INSERTED_ROWS |
|---|---|---:|---:|---:|---:|---:|---:|
| INVALID | NOT_APPLIED | 1 | 4 | 2 | 2 | 3 | 0 |

## 3. Locate rejected rows {#locate}

```sql
SELECT ERROR_NO, ERROR_STAGE, SOURCE_ROW, START_LINE, SELECT_ROW,
       COLUMN_NAME, REASON, DUPLICATE_SOURCE, CONFLICT_SELECT_ROW
FROM V$INSERT_ERRORS
ORDER BY ERROR_NO;
```

| START_LINE | SOURCE_ROW | SELECT_ROW | ERROR_STAGE | REASON |
|---:|---:|---:|---|---|
| 3 | 1 | 2 | CONVERT | VALUE_TOO_LONG |
| 4 | 2 | NULL | READ | INVALID_NUMBER |
| 5 | 3 | 3 | INSERT | DUPLICATE_KEY |

- Line 3 contains `longer` (6 bytes). LABEL allows 4 bytes.
- On line 4, `bad` cannot be read as LONG. This record never reaches the SELECT output.
- ID 1 on line 5 repeats line 2. `DUPLICATE_SOURCE=INPUT` and `CONFLICT_SELECT_ROW=1` identify the first valid input. `TARGET` indicates an existing target key.

Review the counts by cause. Save any details you need before the next validation or error-collecting load.

```sql
SELECT ERROR_STAGE, COLUMN_NAME, REASON, ERROR_COUNT
FROM V$INSERT_ERROR_SUMMARY
ORDER BY ERROR_COUNT DESC, REASON;
```

## 4. Load valid rows first {#load}

**The following steps write data.** Proceed only if partial loads are acceptable. `on_error=skip` skips recoverable CSV read errors. `ON ERROR IGNORE` skips rejected target rows.

```sql
COPY ZZ_SENSOR
FROM FILE '/srv/dfq/sensors.csv'
FORMAT CSV
WITH ('header=true', 'auto_detect=false',
      'type.id=LONG', 'type.label=VARCHAR', 'on_error=skip')
BY NAME ON ERROR IGNORE;

SELECT STATUS, APPLY_STATUS, SELECT_ROWS, READ_REJECTED,
       TARGET_REJECTED, INSERTED_ROWS, REJECTED_ROWS
FROM V$INSERT_RESULT;

SELECT ID, LABEL FROM ZZ_SENSOR ORDER BY ID;
```

With autocommit, the result is `PARTIAL_SUCCESS` and `COMMITTED`. Only IDs 1 and 3 are stored. Three rows are rejected.

## 5. Recheck the two corrected rows {#retry}

Assume the source confirms that the missing numeric ID is 4. Correct the value for ID 2 and omit the duplicate. Save these rows as `sensors-fixed.csv`.

```csv
label,id
long,2
abc,4
```

```sql
VALIDATE COPY ZZ_SENSOR
FROM FILE '/srv/dfq/sensors-fixed.csv'
FORMAT CSV
WITH ('header=true', 'auto_detect=false',
      'type.id=LONG', 'type.label=VARCHAR')
BY NAME;
```

Proceed after confirming `STATUS=VALID`, `VALID_ROWS=2` and `REJECTED_ROWS=0`.

## 6. Load and verify the corrections {#verify}

```sql
COPY ZZ_SENSOR
FROM FILE '/srv/dfq/sensors-fixed.csv'
FORMAT CSV
WITH ('header=true', 'auto_detect=false',
      'type.id=LONG', 'type.label=VARCHAR')
BY NAME;

SELECT ID, LABEL FROM ZZ_SENSOR ORDER BY ID;
```

| ID | LABEL |
|---:|---|
| 1 | ok |
| 2 | long |
| 3 | z |
| 4 | abc |

The last load uses the default policy. `V$INSERT_RESULT` still shows step 5. Check the affected row count and query the target. Replaying the whole file into LOG or TAG can duplicate observations.

## After the exercise {#cleanup}

After comparing results, drop only the table created for this exercise. You can restart by creating the table and loading the files again.

```sql
DROP TABLE ZZ_SENSOR;
```

[VALIDATE](/dbms/sql/syntax/validate/) · [COPY FROM](/dbms/sql/syntax/copy-syntax/#copy-from) · [V$INSERT_ERRORS](/dbms/reference/system-catalog/virtual-table-full/#insert-errors) · [CSV](/dbms/files/read/formats/csv/#empty-load)
