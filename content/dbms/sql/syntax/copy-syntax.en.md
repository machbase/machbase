---
type: dbms
title: COPY FROM FILE and COPY TO FILE
weight: 232
toc: true
description: Choose the direction of transfer. FROM loads rows from a file into a table. TO writes a SELECT result to a single file.
aliases:
  - /dbms/reference/sql/syntax/copy-syntax/
  - /dbms-9.0/reference/sql/syntax/copy-syntax/
---

{{< dbms_since "v9.0.0" >}}

| Purpose | Starting syntax | Effect on the file or table |
|---|---|---|
| Inspect file contents and types | [SELECT ... FROM READ(...)](/dbms/sql/syntax/read-syntax/) | Read the query result |
| Check for load errors first | [VALIDATE COPY](/dbms/sql/syntax/validate/) | Returns one summary row and leaves the target unchanged |
| Load columns directly from the file | [COPY ... FROM FILE](#copy-from) | Adds rows to the target table |
| Select or transform rows | [INSERT ... SELECT](/dbms/sql/syntax/dml-syntax/#insert-select) | Adds the SELECT result to the target |
| Save a query result | [COPY (SELECT ...) TO FILE](#copy-to) | Creates one local file or remote object |

Use [ALTER STAGE … COPY FILE](/dbms/stage/file-actions/) to preserve the original bytes. For CSV to Parquet conversion, combine [READ and COPY TO FILE](/dbms/files/stage-analysis/).

## COPY FROM FILE {#copy-from}

{{< sql_syntax name="copy-from-file" >}}

For [stage input](/dbms/stage/quick-start/#load), write `FROM FILE '@SYS.PLC_DATA/part-01.csv'`. You can list several files in one stage. You need READ on the source and INSERT on the target table.

[Load tutorial](/dbms/ingestion/validate-load/) · [Permissions](/dbms/files/read/operations/#load-access)

Standard Edition requires a file the database server can read and an existing target table. Put single quotes around file paths. If the source and target columns are in different orders, choose **either a target column list or BY NAME**. Put an explicit column list after the table name, or `BY NAME` after the file options.

```text
[VALIDATE] COPY table_name [METADATA] [(column_list)]
FROM FILE 'path_or_uri' [, 'another_path_or_uri' ...]
[FORMAT format_name]
[WITH ('key=value', ...)]
[BY NAME]
[ON ERROR STOP | ON ERROR IGNORE]
```

If you omit `FORMAT`, READ identifies the format. To specify it, use a clause such as `FORMAT CSV`. Quote each option inside `WITH ('header=true')` and separate multiple options with commas. `METADATA` targets TAG metadata. The command reads the file's regular data columns using the same options and column mapping as `INSERT INTO ... SELECT * FROM READ(...)`.

| Format | Check |
|---|---|
| CSV, TSV | Header, types, NULL markers and read errors |
| JSON, JSONL, Parquet | Field names, types and server support |
| NPY, NPZ, HDF5 | Arrays and groups. NPZ `arrays_as_columns=true`, HDF5 `group=/` |
| MCAP, LeRobot | `topic`, `target`, `project.*` |

Remote URIs and multiple paths follow READ support and permissions.
Direct loading excludes SQL string sources, listing, schema and inspection modes, RAW and envelope output.

Using the empty ZZ_MAP table from the [mapping exercise](/dbms/sql/syntax/validate/#mapping), validate the [original file](/assets/dbms-9.0/dfq/validation/sensors.csv) together with the [corrected file](/assets/dbms-9.0/dfq/validation/sensors-fixed.csv). Four rows pass and three are rejected. Both files use LABEL, ID order, but the target uses ID, LABEL. Use the header with `BY NAME`. ID 2 in the first file is rejected because LABEL is too long. That row reserves no key, so the valid ID 2 in the next file passes.

```sql
VALIDATE COPY ZZ_MAP
FROM FILE '/srv/dfq/sensors.csv', '/srv/dfq/sensors-fixed.csv'
FORMAT CSV WITH ('header=true', 'auto_detect=false',
                 'type.id=LONG', 'type.label=VARCHAR')
BY NAME;
```

This statement only validates the data. Avoid loading both the original and corrected files. Choose the actual files to load based on [loading valid rows and retrying only the corrections](/dbms/ingestion/validate-load/#load). The [error policy](/dbms/sql/syntax/validate/#policy) lets you handle CSV and TSV read errors separately from target constraint errors.

## COPY TO FILE {#copy-to}

{{< sql_syntax name="copy-to-file" >}}

DFE (Direct File Export) writes the result of a SELECT to one file or object. Use COPY to export a
table, a view, an aggregate or rows read from another file.

Available in Standard Edition on Linux, macOS and Windows. The build must include Arrow for
Parquet, HDF5 for HDF5 output and libcurl for remote destinations.

### Syntax {#syntax}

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
| S3 URI | Conditional create | Create or replace |
| HTTPS PUT | `If-None-Match: *` | Unconditional PUT |
| [Stage](/dbms/stage/quick-start/#export) | New files only | Unsupported |

For `TO FILE '@SYS.REPORTS/avg.parquet'`, you need `WRITE` on a writable stage. An S3 stage uses its registered profile. You cannot override it with `WITH`. The following profile option applies to direct S3 URIs.

Only S3 accepts WITH, with one option such as `WITH ('target.s3.profile=archive-writer')`. Give
duplicate columns unique aliases. Use CAST for unsupported types. The SELECT list sets column
order. Use ORDER BY with a unique tie breaker for reproducible row order.

### Privileges {#privileges}

For a direct path or URI, SYS grants COPY on the destination to a user in the current database. Table and view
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

[Privileges and operations](/dbms/files/export/operations/)

### Result {#result}

machsql prints `N row(s) saved.`. If there are no rows, it prints `No row saved.` and still creates an empty result file.

Run `COPY TO FILE` as an ordinary statement and check the saved row count. Read the output file with READ in a separate SELECT. In contrast, `VALIDATE COPY` returns one summary row.

### Examples {#examples}

First check that `/srv/export` exists on the server and `hello.csv` does not.

```sql
COPY (SELECT CAST(4659 AS LONG) AS id)
TO FILE '/srv/export/hello.csv' FORMAT CSV;

SELECT id FROM READ('/srv/export/hello.csv',
                    'format=csv', 'header=true', 'type.id=LONG');
```

Reading the saved file returns one integer, 4659. If the file already exists, use a different name.

This is a separate S3 example. Use it when `dfe_events`, a writable bucket, and a server-side profile are ready. Substitute your test bucket, key, and profile name.

```sql
COPY (
    SELECT ts, device_id, reading FROM dfe_events ORDER BY ts
)
TO FILE 's3://sensor-archive/daily/events.parquet'
FORMAT PARQUET MODE CREATE
WITH ('target.s3.profile=archive-writer');
```

[Getting started](/dbms/files/export/getting-started/) · [Save S3 objects](/dbms/files/export/s3/) · [Export tables and save analysis results](/dbms/files/export/table-export/) · [Troubleshooting and support](/dbms/files/export/troubleshooting/)

### Date and time precision {#date-and-time-precision}

{{< dbms_since "v9.0.0" >}}

In Parquet, TIME uses time64[ns] and a local timestamp uses an ISO string with type and precision
metadata.

[File mappings](/dbms/files/export/types/#file90)

### Export and restore numeric arrays {#copy-array}

{{< dbms_since "v9.0.0" >}}

Use `SELECT id, a` to preserve each row’s array. Use `SELECT id, a[0], a[1], a[2]` to export
individual measurements as separate columns.

COPY accepts integer and floating-point arrays. DECIMAL arrays are unsupported.
[Export and restore numeric arrays](/dbms/files/export/types/#numeric-arrays) ·
[COPY / READ](/dbms/files/export/formats/#array-formats)
