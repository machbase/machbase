---
type: docs
title: 'READ / DFQ'
weight: 230
toc: true
aliases:
  - /dbms-9.0/reference/sql/syntax/read-syntax/
---

{{< dbms_since "v9.0.0" >}}

READ is a table function that queries files and datasets, or one column of a supported SELECT result,
as a relation. It is used in Standard Edition and is not called as a scalar function.

```text
SELECT ... FROM READ('path' [, 'path' ...] [, 'name=value' ...]) [alias];
SELECT ... FROM READ('source=path' [, 'name=value' ...]) [alias];
SELECT ... FROM READ('sources=path1,path2' [, 'name=value' ...]) [alias];
SELECT ... FROM READ('SELECT ...' [, 'name=value' ...]) [alias];
```

Every READ argument is a SQL string literal. Do not mix positional files, source, and sources.
Do not place a positional file after the first name=value. An ordinary option is split at its first
equals sign; later equals signs and whitespace are part of the value. An input config JSON is not
supported.
The classification and constraints of the inner SELECT string follow the SQL input section below.

Use positional paths or `sources=` to list ordinary paths or URIs of one scheme. Supported schemes
are file, HTTP, HTTPS, FTP, FTPS, TFTP and S3. Duplicate paths and mixed schemes are rejected. Use
compatible files supported by the same reader.

Globs apply only to ordinary paths. Use `source.mode=prefix` only with one S3 URI ending in `/` and `format=parquet`. [List syntax](../../../../dfq/read-options/#source-list) · [Format rules](../../../../dfq/multiple-files/#format-rules) · [S3 Parquet](../../../../dfq/remote-read/s3/#s3-parquet-multiple)

## Read field bytes as BINARY {#binary-fields}

{{< dbms_since "v9.0.0" >}}

Select a field with `project.image=data` and retrieve bytes with `type.image=BINARY` or
`type.image=VARBINARY`. Use numeric ARRAY for element-wise calculations.
[Read field bytes as BINARY](../../../../dfq/read-options/#binary-fields)

```sql
SELECT image
FROM READ(
    '/srv/dfq/binary/robot.mcap', 'format=mcap',
    'topic=/camera/image/compressed', 'project.image=data',
    'type.image=BINARY'
)
LIMIT 1;
```

## Return Modes and Options

The returned columns vary with the reader, target, mode, columns, project, and column settings.
Several files must also satisfy the compatibility conditions of the same reader. Types are not widened
automatically during execution.

- [All the common options and modes](/dbms/dfq/read-options/)
- [Every option, combination, and return example per format](/dbms/dfq/formats/)
- [Types, fields, and raw representations](/dbms/dfq/extract/)

## SQL Result Input and READ_INFER

An inner SELECT must return a single VARCHAR, TEXT, CLOB, JSON, BINARY, or BLOB column.
Each cell is interpreted as an independent input. NULLs are skipped, and the original ID is not
returned automatically.
Only a single SELECT or a WITH SELECT is permitted; DML, DDL, multiple statements, binds, outer
correlated references, a recursive SQL source, and SELECT FOR UPDATE are rejected. The calling user's
privileges apply.

```text
SELECT /*+ READ_INFER(alias,FULL) */ ... FROM READ('SELECT ...', ...) alias;
SELECT /*+ READ_INFER(alias,SAMPLE,input_rows,logical_records) */ ...
FROM READ('SELECT ...', ...) alias;
```

The hint names the exact READ alias of the outer query block. The default inference uses at most 32
input rows and a total of 20,480 logical records. FULL uses the whole inner SELECT result for
inference.
The SAMPLE limits are positive values; an incorrect alias, a duplicate, and a zero or negative limit
are errors.
An outer WHERE or LIMIT does not restrict the inner inference scope. On execute, the inner SELECT is
run again. The file-only snapshot, revision, filename, and persistent token features are unavailable.

See [the runnable examples and empty-input handling](/dbms/dfq/sql-source/).

## Privileges and File Lifetime

An ordinary user needs directory READ privileges and server OS file read permission.
Files are checked against the executing user even through a VIEW. For when the privilege and source
checks happen on an open cursor and on a new execution, see
[privileges and operations](/dbms/dfq/operations/).

## Array options

| Option | Format | Default | Effect |
| --- | --- | --- | --- |
| `nan_as_null` | NPY, NPZ, HDF5 | false | Convert all NaNs to SQL NULL before type conversion, including genuine NaNs. |
| `arrays_as_columns` | NPZ | false | Join equal-length 1-D scalar arrays by index. Cannot be combined with `array=`. |
| `fill_value_as_null` | HDF5 | false | Apply the explicit, same-type `_FillValue` of a numeric dataset. |

[13.8 Converting files with DFQ and DFE](/dbms/dfe/conversion/)

## Specify time columns

{{< dbms_since "v9.0.0" >}}

Use TIME for time of day, LOCAL_TIMESTAMP for local dates with times and DATETIME for instants.

[CSV example](../../../../dfq/read-options/#file90)
