---
type: dbms
title: VALIDATE
weight: 233
toc: true
description: Find unreadable values and target constraint violations in a file or a SELECT result before writing to a table.
aliases:
  - /dbms/reference/sql/syntax/validate/
---

{{< dbms_since "v9.0.0" >}}

First identify the **input to validate** on Standard Edition. Both forms return one summary row without writing to the table. Check access to the target table and source before you run the statement.

| Input | Statement to use | Matching columns by name |
|---|---|---|
| Load directly from the source file | [VALIDATE COPY](#rail-validate-copy) | Place `BY NAME` after the final file option |
| SELECT result, filter, conversion, join, or aggregation | [VALIDATE INSERT](#rail-validate-select) | Place `BY NAME` after the target table and before SELECT |

{{< sql_syntax name="validate-copy" >}}

`VALIDATE COPY` checks READ on the [shared file](/dbms/files/stage/quick-start/#load) and INSERT on the target. It adds no rows. The actual COPY checks the input and privileges again.

{{< sql_syntax name="validate-select" >}}

```text
VALIDATE COPY table_name [METADATA] [(column_list)]
FROM FILE 'path_or_uri' [, 'another_path_or_uri' ...]
[FORMAT format_name]
[WITH ('key=value', ...)]
[BY NAME]
[ON ERROR STOP | ON ERROR IGNORE]

VALIDATE INSERT INTO table_name [METADATA] [(column_list) | BY NAME]
SELECT ...
[ON ERROR STOP | ON ERROR IGNORE]
```

You need [INSERT on the target and read access to the source](/dbms/operations/security/privileges/#load-permissions). Syntax, column mapping, or privilege errors can fail before execution, so they are not collected as row errors. This feature does not apply to `INSERT ... VALUES`. Only SELECT output after WHERE, JOIN, GROUP BY, and LIMIT undergoes target validation. Validation does not reserve keys. Changes to the file or target can affect the subsequent load.

## Choose an error policy {#policy}

For example, a CSV value of `bad` that cannot be read as LONG is a read error. An input ID that already exists in the target is a target error. Select a policy at each stage. A dash in the table indicates an omitted option.

{{< dbms-lab "validate" "Correct failed rows in a sensor file and retry" >}}

[Walk through validation and retrying rejected rows](/dbms/ingestion/validate-load/)

| Execute | READ | ON ERROR | Behavior |
|---|---|---|---|
| VALIDATE | — | — | Collect both types of errors and store zero rows |
| VALIDATE | `on_error=error` | STOP | Stop at the first error |
| LOAD | — | — | Stop at the first error |
| LOAD | `on_error=skip` | — | Skip read errors only. No new session diagnostics |
| LOAD | — | IGNORE | Collect target errors and stop on read errors |
| LOAD | `on_error=skip` | IGNORE | Collect both kinds and load valid rows |

LOAD runs an actual import without `VALIDATE`. `ON ERROR STOP` applies to errors at the target. Quoting errors that obscure record boundaries, file access failures, SELECT expression errors, insufficient memory, and cancellation can abort the statement. Other formats follow their respective READ rules.

## Map columns by position or name {#mapping}

If temperature and humidity are both DOUBLE, swapped values can pass type checks.
For a temperature-first target and input humidity 65, temperature 23, positional mapping stores 65 as temperature.
`BY NAME` stores 23.

Place the [corrected CSV](/assets/dbms-9.0/dfq/validation/sensors-fixed.csv) in `/srv/dfq/`. In an empty practice schema, all three checks below accept two rows. The [exercise SQL](/assets/dbms-9.0/dfq/validation/mapping.sql) also includes the transaction and preview examples that follow.

```sql
CREATE TRANSACTION TABLE ZZ_MAP (ID LONG PRIMARY KEY, LABEL VARCHAR(4));

VALIDATE COPY ZZ_MAP(LABEL, ID)
FROM FILE '/srv/dfq/sensors-fixed.csv' FORMAT CSV
WITH ('header=true');

VALIDATE COPY ZZ_MAP
FROM FILE '/srv/dfq/sensors-fixed.csv' FORMAT CSV
WITH ('header=true') BY NAME;

VALIDATE INSERT INTO ZZ_MAP BY NAME
SELECT * FROM READ('/srv/dfq/sensors-fixed.csv', 'format=csv', 'header=true');
```

- Positions are the default. Choose either an explicit target list or `BY NAME`. Omitted columns follow INSERT rules for defaults, NULLs and generated keys.
- Supply `AS` aliases for expressions or headerless input. IGNORE cannot bypass mapping errors caused by generated, duplicate or unknown names.

```sql
CREATE TRANSACTION TABLE ZZ_SOURCE (
    SEQ INTEGER PRIMARY KEY,
    DEVICE_NO LONG,
    NOTE VARCHAR(16)
);

INSERT INTO ZZ_SOURCE VALUES (1, 10, 'ok');
INSERT INTO ZZ_SOURCE VALUES (2, 10, 'new');
INSERT INTO ZZ_SOURCE VALUES (3, 11, 'longer');

VALIDATE INSERT INTO ZZ_MAP BY NAME
SELECT NOTE AS LABEL, DEVICE_NO AS ID
FROM ZZ_SOURCE
ORDER BY SEQ;

SELECT SELECT_ROW, COLUMN_NAME, REASON,
       DUPLICATE_SOURCE, CONFLICT_SELECT_ROW
FROM V$INSERT_ERRORS ORDER BY ERROR_NO;
```

The first row passes.
The second repeats an ID and the third exceeds the LABEL limit.
Only the first error per row is recorded.
Recheck after correcting it.

## Checks by target {#targets}

- TRANSACTION checks primary keys, composite UNIQUE keys and unique JSON paths. It cannot predict omitted generated keys.
- LOOKUP and VOLATILE check existing and incoming keys. IGNORE preserves existing values.
- LOG checks types, lengths and representable values. Check for duplicates before retrying.
- TAG accepts repeated measurements for one name. Validation checks bounds and new tag requirements without registering tags. `METADATA` checks duplicate names and bounds.

## Check what was applied {#apply}

A completed validation returns one row with these 14 columns.

```text
EXECUTION_ID, EXECUTION_MODE, OPERATION, TARGET_TABLE, STATUS, APPLY_STATUS,
SELECT_ROWS, VALID_ROWS, READ_REJECTED, TARGET_REJECTED, REJECTED_ROWS,
INSERTED_ROWS, STORED_ERRORS, OMITTED_ERRORS
```

`SELECT_ROWS` counts output rows successfully read and passed to the target. `REJECTED_ROWS` adds read rejections and target rejections. Even when `VALID_ROWS` is positive, `VALIDATE` reports `INSERTED_ROWS` as 0.

For a real load, check the inserted row count. If you used `ON ERROR IGNORE`, query the [diagnostic views](/dbms/reference/system-catalog/virtual-table-full/#insert-errors) on the same connection.

| STATUS | Outcome |
|---|---|
| VALID / INVALID | Validation completed without or with rejections, respectively. An empty input can be VALID. |
| SUCCESS / PARTIAL_SUCCESS / ALL_REJECTED | All rows loaded / some rows loaded / all rows rejected |
| FAILED | The operation stopped. Check the SQL error and FATAL_MESSAGE. |

| APPLY_STATUS | Storage outcome |
|---|---|
| NOT_APPLIED | Validation only |
| COMMITTED / PENDING_COMMIT / ROLLED_BACK | Committed / awaiting a commit in an explicit transaction / rolled back |
| APPLIED / PARTIAL / UNKNOWN | Valid rows applied / some rows applied before the operation stopped / inspect the target directly |

### Compare loading and rolling back after validation {#compare-loading-and-rolling-back-after-validation}

Use the empty ZZ_MAP and populated ZZ_SOURCE tables above. The next example omits `VALIDATE` and changes the data. Run the statements one at a time on the same practice connection and roll back at the end. One row awaits commit and two are rejected. After rollback, ZZ_MAP has zero rows.

```sql
BEGIN;

INSERT INTO ZZ_MAP BY NAME
SELECT NOTE AS LABEL, DEVICE_NO AS ID
FROM ZZ_SOURCE
ORDER BY SEQ
ON ERROR IGNORE;

SELECT STATUS, APPLY_STATUS, INSERTED_ROWS, REJECTED_ROWS
FROM V$INSERT_RESULT;
SELECT ID, LABEL FROM ZZ_MAP ORDER BY ID;

ROLLBACK;

SELECT COUNT(*) FROM ZZ_MAP;
```

Diagnostics record the state at statement completion. A subsequent COMMIT or ROLLBACK does not update them. Even if `INSERTED_ROWS` was 1 before a stop, a TRANSACTION result of ROLLED_BACK leaves zero rows, while a LOG result of PARTIAL leaves one. Query the target before retrying.

A regular load or `ON ERROR STOP` can leave the previous validation diagnostics in place. Check the current target, execution mode, and execution ID. [Application connection management](/dbms/files/read/clients/#validate-client) · [Preview and clear error values](/dbms/sql/syntax/system-session-alter-syntax/#insert-preview)
