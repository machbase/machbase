---
type: dbms
title: Query files and query results with READ
weight: 231
toc: true
description: Select the READ arguments for a single CSV, multiple remote objects, or a JSON column in a table.
aliases:
  - /dbms/reference/sql/syntax/read-syntax/
  - /dbms-9.0/reference/sql/syntax/read-syntax/
---

{{< dbms_since "v9.0.0" >}}

In Standard Edition, READ returns rows and columns. Use it like a table after `FROM` in a SELECT. To store the result in a table, use [INSERT SELECT](/dbms/sql/syntax/dml-syntax/#insert-select) or [COPY FROM FILE](/dbms/sql/syntax/copy-syntax/#copy-from).

In the [stage example](/dbms/files/access/#shared), `@SYS.DATA/2026/` lists entries and `@SYS.DATA/2026/sensor.csv` returns CSV rows.

## Choose the input form {#choose-the-input-form}

{{< sql_syntax name="read" >}}

| Input | How to specify it | Examples |
|---|---|---|
| One file | Positional argument or `source=` | [Sensor CSV](/dbms/files/read/getting-started/) |
| Shared file | `'@SYS.PLC_DATA/part-01.csv'` | [Stage paths](/dbms/stage/#path) |
| Stage directory | `READ('@SYS.LIST_LAB/logs/', 'stage.pattern=*.csv')` | [Recursive search and options](/dbms/sql/syntax/stage-syntax/#directory-options) |
| Multiple files | Separate positional arguments or a `sources=` list | [Multiple inputs](/dbms/files/read/multiple-files/) |
| URL or object storage | A URI accessible from the server | [Remote files](/dbms/files/read/remote-read/) |
| A table cell | String containing an inner SELECT that returns one column | [SQL results as input](/dbms/files/read/sql-source/) |

```text
SELECT ... FROM READ('path' [, 'path' ...] [, 'name=value' ...]) [alias];
SELECT ... FROM READ('source=path' [, 'name=value' ...]) [alias];
SELECT ... FROM READ('sources=path1,path2' [, 'name=value' ...]) [alias];
SELECT ... FROM READ('SELECT ...' [, 'name=value' ...]) [alias];
```

This example shows where to place file arguments and options in SQL. Unpack the [input data](/assets/dbms/en/9.0/dfq/samples.zip) into `/srv/dfq` on the server. Running the query returns **5 rows with a sum of 150**.

```sql
SELECT COUNT(*) AS N, SUM(v) AS TOTAL
FROM READ('/srv/dfq/sensor.csv', 'format=csv', 'header=true',
          'type.id=LONG', 'type.v=LONG');
```

Every READ argument is a SQL string literal. Do not mix positional files, source, and sources.
Do not place a positional file after the first name=value. An ordinary option is split at its first
equals sign. Later equals signs and whitespace are part of the value. An input config JSON is not
supported.
The classification and constraints of the inner SELECT string follow the SQL input section below.

Use positional paths or `sources=` to list ordinary paths or URIs of one scheme. Supported schemes
are file, HTTP, HTTPS, FTP, FTPS, TFTP and S3. Duplicate paths and mixed schemes are rejected. Use
compatible files supported by the same reader.

Use globs to read data from local paths and local stages. For `source.mode=prefix`, use one S3 URI
or S3 stage path ending in `/` and `format=parquet`. [List syntax](/dbms/files/read/read-options/#source-list) · [Format rules](/dbms/files/read/multiple-files/#format-rules) · [S3 Parquet](/dbms/files/read/remote-read/s3/#s3-parquet-multiple)

## Read field bytes as BINARY {#binary-fields}

{{< dbms_since "v9.0.0" >}}

Select a field with `project.image=data` and retrieve bytes with `type.image=BINARY` or
`type.image=VARBINARY`. Use numeric ARRAY for element-wise calculations.
[Read field bytes as BINARY](/dbms/files/read/read-options/#binary-fields)

```sql
SELECT image
FROM READ(
    '/srv/dfq/binary/robot.mcap', 'format=mcap',
    'topic=/camera/image/compressed', 'project.image=data',
    'type.image=BINARY'
)
LIMIT 1;
```

## Return modes and options {#return-modes-and-options}

The returned columns vary with the reader, target, mode, columns, project, and column settings.
Several files must also satisfy the compatibility conditions of the same reader. Types are not widened
automatically during execution.

- [All the common options and modes](/dbms/files/read/read-options/)
- [Every option, combination, and return example per format](/dbms/files/read/formats/)
- [Types, fields, and raw representations](/dbms/files/read/extract/)

## SQL result input and READ_INFER {#sql-result-input-and-read-infer}

An inner SELECT must return a single VARCHAR, TEXT, CLOB, JSON, BINARY, or BLOB column.
Each cell is interpreted as an independent input. NULLs are skipped, and the original ID is not
returned automatically.
Only a single SELECT or a WITH SELECT is permitted. DML, DDL, multiple statements, binds, outer
correlated references, a recursive SQL source, and SELECT FOR UPDATE are rejected. The calling user's
privileges apply.

```text
SELECT /*+ READ_INFER(alias,FULL) */ ... FROM READ('SELECT ...', ...) alias;
SELECT /*+ READ_INFER(alias,SAMPLE,input_rows,logical_records) */ ...
FROM READ('SELECT ...', ...) alias;
```

Specify the exact READ alias in the outer query block when using a hint. By default, schema inference considers up to 32 input rows and 20,480 logical records in total. FULL uses the entire inner SELECT result. SAMPLE limits must be positive. Invalid aliases, duplicate hints, and zero or negative limits cause errors. The outer WHERE and LIMIT do not bound the inner inference. The inner SELECT runs again at execution time. Input can change between the two runs, so compare the inferred types with the range of actual values. File-only snapshot, revision, filename, and persistent token features are unavailable.

See [the runnable examples and empty-input handling](/dbms/files/read/sql-source/).

## Privileges and file lifetime {#privileges-and-file-lifetime}

For local files, ordinary users need READ on the directory, and the server's OS account must be able to read the file. For remote input, check the [endpoint and credential source](/dbms/operations/security/privileges/#dfq-file-reads) as well. File permissions are checked for the executing user even through a VIEW. See [Privileges and operations](/dbms/files/read/operations/) for when permissions and sources are checked on open cursors and new executions.

## Array options {#array-options}

| Option | Format | Default | Effect |
| --- | --- | --- | --- |
| `nan_as_null` | NPY, NPZ, HDF5 | false | Convert all NaNs to SQL NULL before type conversion, including genuine NaNs. |
| `arrays_as_columns` | NPZ | false | Join equal-length 1-D scalar arrays by index. Cannot be combined with `array=`. |
| `fill_value_as_null` | HDF5 | false | Apply the explicit, same-type `_FillValue` of a numeric dataset. |

[Convert files with DFQ and DFE](/dbms/files/export/conversion/)

## Specify time columns {#specify-time-columns}

{{< dbms_since "v9.0.0" >}}

Use TIME for time of day, LOCAL_TIMESTAMP for local dates with times and DATETIME for instants.

[CSV example](/dbms/files/read/read-options/#file90)
