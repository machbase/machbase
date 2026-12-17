---
type: docs
title: 'VALIDATE'
weight: 232
toc: true
---

{{< dbms_since "v9.0.0" >}}

[Walk through validation and retrying rejected rows](../../../../dfq/validate-load/)

Check a file or SELECT result against a target without writing rows in Standard Edition.
Use [COPY FROM FILE](../copy-syntax/#copy-from) for direct imports and [INSERT SELECT](../dml-syntax/#insert-select) for conversions, filters, joins or aggregates.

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

You need INSERT on the target and read access to the source.
These options do not apply to `INSERT ... VALUES`.
Target checks cover SELECT output after WHERE, JOIN, GROUP BY and LIMIT.
Validation reserves no keys.
Changes to the input or target can change the actual load result.

## Choose an error policy {#policy}

Set the CSV or TSV reader policy separately from the target row policy.
A dash means the option is omitted.

| Statement | READ | ON ERROR | Behavior |
|---|---|---|---|
| VALIDATE | — | — | Collect both kinds of errors without writing rows |
| VALIDATE | `on_error=error` | STOP | Stop at the first error |
| LOAD | — | — | Stop at the first error |
| LOAD | `on_error=skip` | — | Skip read errors only. No new session diagnostics |
| LOAD | — | IGNORE | Collect target errors and stop on read errors |
| LOAD | `on_error=skip` | IGNORE | Collect both kinds and load valid rows |

LOAD means executing without `VALIDATE`.
`ON ERROR STOP` controls target errors.
Ambiguous record boundaries, inaccessible files, expression failures, memory limits and cancellation can abort a statement.
Other formats follow their own READ rules.

## Map columns by position or name {#mapping}

If temperature and humidity are both DOUBLE, swapped values can pass type checks.
For a temperature-first target and input humidity 65, temperature 23, positional mapping stores 65 as temperature.
`BY NAME` stores 23.

Place the [corrected CSV](/assets/dbms-9.0/dfq/validation/sensors-fixed.csv) in `/srv/dfq/`.
Run in an empty practice schema.
All three checks accept two rows.
The [SQL script](/assets/dbms-9.0/dfq/validation/mapping.sql) also includes the transaction and preview examples.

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

Validation returns one summary row.
For a load, check the affected count.
With `ON ERROR IGNORE`, also check the [diagnostic views](../../../system-catalog/virtual-table-full/#insert-errors) on the same connection.

| STATUS | Outcome |
|---|---|
| VALID / INVALID | Validation finished without / with rejections. Empty input can be VALID |
| SUCCESS / PARTIAL_SUCCESS / ALL_REJECTED | All / some / no rows accepted during load |
| FAILED | Aborted. Check the SQL error and FATAL_MESSAGE |

| APPLY_STATUS | Data changes |
|---|---|
| NOT_APPLIED | Validation only |
| COMMITTED / PENDING_COMMIT / ROLLED_BACK | Committed / awaiting a transaction decision / rolled back |
| APPLIED / PARTIAL / UNKNOWN | Accepted rows applied / some rows remain after failure / verify target |

Use ZZ_MAP and ZZ_SOURCE from above.
One row awaits commit and two are rejected.
After rollback ZZ_MAP is empty.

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

Diagnostics describe statement completion.
Later COMMIT or ROLLBACK does not update them.
If INSERTED_ROWS was 1 before failure, TRANSACTION with ROLLED_BACK keeps zero new rows while LOG with PARTIAL keeps one.
Verify the target before retrying.

[CSV](../../../../dfq/validate-load/) · [ALTER SESSION](../system-session-alter-syntax/#insert-preview)
