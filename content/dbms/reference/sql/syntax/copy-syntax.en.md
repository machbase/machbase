---
type: docs
title: 'COPY FROM FILE / COPY TO FILE'
weight: 231
toc: true
aliases:
  - /dbms-9.0/reference/sql/syntax/copy-syntax/
---

{{< dbms_since "v9.0.0" >}}

## COPY FROM FILE {#copy-from}

[Load tutorial](../../../../dfq/validate-load/) · [Permissions](../../../../dfq/operations/#load-access)

In Standard Edition, load server-readable files into a table.
Prefix the statement with `VALIDATE` to check without writing.
[COPY TO FILE](#copy-to) exports query results.

```text
[VALIDATE] COPY table_name [METADATA] [(column_list)]
FROM FILE 'path_or_uri' [, 'another_path_or_uri' ...]
[FORMAT format_name]
[WITH ('key=value', ...)]
[BY NAME]
[ON ERROR STOP | ON ERROR IGNORE]
```

Omit `FORMAT` to let READ determine the format.
Supply READ options as quoted strings in `WITH`.
`METADATA` targets TAG metadata.
Ordinary file columns follow the same load path as `INSERT INTO ... SELECT * FROM READ(...)` with equivalent options and mapping.

| Format | Check |
|---|---|
| CSV, TSV | Header, types, NULL markers and read errors |
| JSON, JSONL, Parquet | Field names, types and server support |
| NPY, NPZ, HDF5 | Arrays and groups. NPZ `arrays_as_columns=true`, HDF5 `group=/` |
| MCAP, LeRobot | `topic`, `target`, `project.*` |

Remote URIs and multiple paths follow READ support and permissions.
Direct loading excludes SQL string sources, listing, schema and inspection modes, RAW and envelope output.

Check the [original](/assets/dbms-9.0/dfq/validation/sensors.csv) and [corrected file](/assets/dbms-9.0/dfq/validation/sensors-fixed.csv) together against empty ZZ_MAP from the [mapping exercise](../validate/#mapping).
Four rows pass and three fail.
The rejected ID 2 does not reserve the key.

```sql
VALIDATE COPY ZZ_MAP
FROM FILE '/srv/dfq/sensors.csv', '/srv/dfq/sensors-fixed.csv'
FORMAT CSV WITH ('header=true', 'auto_detect=false',
                 'type.id=LONG', 'type.label=VARCHAR')
BY NAME;
```

[VALIDATE](../validate/) · [12.13](../../../../dfq/validate-load/) · [READ](../read-syntax/)

## COPY TO FILE {#copy-to}

DFE (Direct File Export) writes the result of a SELECT to one file or object. Use COPY to export a
table, a view, an aggregate or rows read from another file.

Available in Standard Edition on Linux, macOS and Windows. The build must include Arrow for
Parquet, HDF5 for HDF5 output and libcurl for remote destinations.

### Syntax

```bnf
<copy> ::= "COPY" "(" <select> ")" "TO" "FILE" <destination>
           "FORMAT" <format> <mode-opt> <with-opt>
<destination> ::= <sql-string>
<format> ::= "PARQUET" | "CSV" | "TSV" | "JSONL" | "JSON" | "NPY" | "NPZ" | "HDF5"
<mode-opt> ::= ε | "MODE" "CREATE" | "MODE" "REPLACE"
<with-opt> ::= ε | "WITH" "(" <s3-option> ")"
<s3-option> ::= "'" "target.s3.profile=" <profile-name> "'"
```

Enclose the SELECT in parentheses. Quote one server path or URI with single quotes. FORMAT
determines the encoding regardless of the extension. Keep FORMAT, MODE and WITH in this order. ε
means omission.

| Destination | CREATE (default) | REPLACE |
| --- | --- | --- |
| Path or file URI | New file | Syntax error |
| S3 | Conditional create | Create or replace |
| HTTPS PUT | `If-None-Match: *` | Unconditional PUT |

Only S3 accepts WITH, with one option such as `WITH ('target.s3.profile=archive-writer')`. Give
duplicate columns unique aliases. Use CAST for unsupported types. The SELECT list sets column
order. Use ORDER BY with a unique tie breaker for reproducible row order.

### Privileges

In the current database, SYS grants COPY on the destination to an existing user. Table and view
inputs require query privileges. READ sources need their own READ grant. Each execution checks the
grant again, even for prepared statements.

```bnf
<grant> ::= "GRANT" "COPY" "ON" <scope> "TO" <user>
<revoke> ::= "REVOKE" "COPY" "ON" <scope> "FROM" <user>
<scope> ::= "DIRECTORY" <absolute-directory> | "ENDPOINT" <https-origin> <auth>
<auth> ::= ε | "PROFILE" <profile-string> | "USING" "ENVIRONMENT"
```

DIRECTORY covers the absolute directory and its descendants. ENDPOINT matches the HTTPS scheme,
host, effective port and credential source. The default port is 443. Omit paths, queries and host
patterns. Enforce object key restrictions at the storage service.

[13.11 Privileges and operations](/dbms/dfe/operations/)

### Result

machsql prints `N row(s) saved.` or `No row saved.` for zero rows. A successful empty export still
creates a file.

Execute COPY as a statement and check the affected row count. The embedded API reports zero result
columns. Do not fetch from COPY. To inspect the data, run a separate SELECT with READ.

### Examples

```sql
COPY (SELECT CAST(4659 AS LONG) AS id)
TO FILE '/srv/export/hello.csv' FORMAT CSV;

SELECT id FROM READ('/srv/export/hello.csv',
                    'format=csv', 'header=true', 'type.id=LONG');

COPY (
    SELECT ts, device_id, reading FROM dfe_events ORDER BY ts
)
TO FILE 's3://sensor-archive/daily/events.parquet'
FORMAT PARQUET MODE CREATE
WITH ('target.s3.profile=archive-writer');
```

[13.1 Getting started](/dbms/dfe/getting-started/) · [13.6 Saving objects to S3](/dbms/dfe/s3/) · [13.9 Exporting table data and aggregates](/dbms/dfe/table-export/) · [13.12 Troubleshooting and limits](/dbms/dfe/troubleshooting/)

### Date and time precision

{{< dbms_since "v9.0.0" >}}

In Parquet, TIME uses time64[ns] and a local timestamp uses an ISO string with type and precision
metadata.

[File mappings](../../../../dfe/types/#file90)

### Export and restore numeric arrays {#copy-array}

{{< dbms_since "v9.0.0" >}}

Use `SELECT id, a` to preserve each row’s array. Use `SELECT id, a[0], a[1], a[2]` to export
individual measurements as separate columns.

COPY accepts integer and floating-point arrays. DECIMAL arrays are unsupported.
[Export and restore numeric arrays](../../../../dfe/types/#numeric-arrays) ·
[COPY / READ](../../../../dfe/formats/#array-formats)
