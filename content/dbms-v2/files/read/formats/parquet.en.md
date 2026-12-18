---
type: dbms-v2
title: Read Parquet files
weight: 50
toc: true
original: /dbms/dfq/formats/parquet/
description: Compare the schemas of two files, select columns, and trace nested fields to their source paths.
nextstep: files/export/formats/parquet
---

{{< dbms_since "v9.0.0" >}}

Before reading observations split across files in one query, compare the column names, order, logical
types, nullability and metadata that define their meaning. `union_by_name=true` cannot reorder
columns to align the files.

{{< v2-path "Inspect Parquet data" "[Inspect schema](#example-6)" "[Select fields](#example-2)" "[Add a source column](#example-3)" "[Sum two files](#example-4)" >}}

`sensor.parquet` contains `id`, `v`, `label`, `day`, `pose` and `items`. Select `pose.x` to compare
positions or `items[0]` if you only want the first element. If list lengths differ by observation,
check element counts and parent IDs together in [Expand array elements](#example-7).

## Prepare the exercise {#prepare-the-exercise}

Extract the [exercise files](/assets/dbms-v2/en/9.0/dfq/samples.zip) into an empty `/srv/dfq` directory
on the **DB server**. If you change the directory, replace `/srv/dfq` in the SQL as well. [Check the connection and permissions](/dbms-v2/files/read/getting-started/),
then run one statement at a time.

Use a package that supports Parquet. `sensor.parquet` declares its types and structure in the file
and has no separate CSV header row. In the basic sensor sample, `id` runs from 1 to 5 and `v` is
10 times the ID. The IDs sum to 15 and the measurements to 150. Inconsistent declarations across
files cause `SCHEMA_MISMATCH`. For remote files, see [`validate_columns=projected` and the read range](/dbms-v2/files/read/operations/#parquet-column-checks).
Validating selected columns tells you nothing about the integrity of the others. See [The first response for a remote file](/dbms-v2/files/read/remote-read/ranges/#binary)
to learn why a `206` response can contain a whole small file.

<a id="example-1"></a>

### 1. Declared source types and aggregates {#1-declared-source-types-and-aggregates}

Use the file’s declared schema and internal compression.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/sensor.parquet', 'format=parquet', 'parallel=false') ;
```

| N | TOTAL |
| --- | --- |
| 5 | 150 |

1 row returned · [Download SQL](/assets/dbms-9.0/dfq/parquet/01.sql)

## Find an example by task {#find-an-example-by-task}

| Purpose | Settings combined | Example |
|---|---|---|
| Declared source types and aggregates | `format`, `parallel` | [Example 1](#example-1) |
| Project nested scalars | `format`, `project.key`, `project.x`, `project.first` | [Example 2](#example-2) |
| Inspect source files and SQL numeric types | `format`, `filename`, `type.id` | [Example 3](#example-3) |
| Querying several files of the same schema | `format`, `sources`, `parallel` | [Example 4](#example-4) |
| Retain nested object structure | `format`, `columns`, `target`, `row`, `field` | [Example 5](#example-5) |
| Checking the actual returned columns and types | `format`, `mode`, `view` | [Example 6](#example-6) |
| Expanding array elements | `format`, `mode`, `target`, `row`, `field` | [Example 7](#example-7) |

[All options](#all-format-options) · [Errors and fixes](#errors-and-fixes) · [Types and structure](#type-structure-and-representation-rules)
· [Extract bytes](#field-bytes) · [Restore arrays from COPY output](#read-copy-array)

Long results show only the first rows. The count refers to all rows returned.

## Combine options {#combine-options}

<a id="example-2"></a>

### 2. Project nested scalars {#2-project-nested-scalars}

In the first row, `pose.x` is 0.5 and `items[0]` is 1. Selecting a specific position keeps one
row per observation, even if the original structure contains multiple elements.

```sql
SELECT key,x,first
FROM READ('/srv/dfq/sensor.parquet', 'format=parquet', 'project.key=id',
 'project.x=pose.x',
 'project.first=items[0]') ORDER BY key LIMIT 3;
```

| key | x | first |
| --- | --- | --- |
| 1 | 0.5 | 1 |
| 2 | 1.0 | 2 |
| 3 | 1.5 | 3 |

3 rows returned · [Download SQL](/assets/dbms-9.0/dfq/parquet/02.sql)

<a id="example-3"></a>

### 3. Check file names and SQL numeric types {#3-check-file-names-and-sql-numeric-types}

Avoid naming conflicts between the virtual filename column and an original column.

```sql
SELECT id,v,filename
FROM READ('/srv/dfq/sensor.parquet', 'format=parquet', 'filename=true',
 'type.id=LONG') LIMIT 3;
```

| id | v | filename |
| --- | --- | --- |
| 1 | 10 | /srv/dfq/sensor.parquet |
| 2 | 20 | /srv/dfq/sensor.parquet |
| 3 | 30 | /srv/dfq/sensor.parquet |

3 rows returned · [Download SQL](/assets/dbms-9.0/dfq/parquet/03.sql)

<a id="example-4"></a>

### 4. Query files with the same schema {#4-query-files-with-the-same-schema}

The column names, order, types, nullability, and semantic metadata must match.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('format=parquet', 'sources=/srv/dfq/part-1.parquet,/srv/dfq/part-2.parquet',
 'parallel=false') ;
```

| N | TOTAL |
| --- | --- |
| 10 | 300 |

1 row returned · [Download SQL](/assets/dbms-9.0/dfq/parquet/04.sql)

<a id="example-5"></a>

### 5. Preserve the structure of nested objects {#5-preserve-the-structure-of-nested-objects}

Read the selected object structure as DATA.

```sql
SELECT DATA
FROM READ('/srv/dfq/sensor.parquet', 'format=parquet', 'columns=envelope',
 'target=rows',
 'row=0',
 'field=pose') ;
```

| DATA |
| --- |
| {"x":0.5} |

1 row returned · [Download SQL](/assets/dbms-9.0/dfq/parquet/05.sql)

<a id="example-6"></a>

### 6. Check result columns and types {#6-check-result-columns-and-types}

This schema describes READ’s own output before the outer SELECT evaluates its expressions.

```sql
SELECT COLUMN_NAME,SQL_TYPE
FROM READ('/srv/dfq/sensor.parquet', 'format=parquet', 'mode=inspect',
 'view=columns') ORDER BY COLUMN_ORDINAL;
```

The first 3 of the 6 result rows are shown.

| COLUMN_NAME | SQL_TYPE |
| --- | --- |
| id | LONG |
| v | LONG |
| label | TEXT |

6 rows returned · [Download SQL](/assets/dbms-9.0/dfq/parquet/06.sql)

<a id="example-7"></a>

### 7. Expand array elements {#7-expand-array-elements}

The first observation has two elements in `items`, so the result contains 2 rows. Here the row
count gives the number of elements. Compare the result with [selecting a specific position](#example-2).

```sql
SELECT *
FROM READ('/srv/dfq/sensor.parquet', 'format=parquet', 'mode=elements',
 'target=rows',
 'row=0',
 'field=items') ;
```

The result has 2 rows with columns `_SOURCE`, `_TARGET`, `_ROW`, `_TIME_NS`, `_CLOCK`, `DATA`, `_META`, `_REFS`, `_ELEMENT`
and `_INDEX`.

2 rows returned · [Download SQL](/assets/dbms-9.0/dfq/parquet/07.sql)

## Return a numeric array {#return-a-numeric-array}

Projecting a one-dimensional numeric LIST from Parquet preserves the actual length and NULL elements.
Specify the return type, for example `type.payload=DOUBLE[65536]`. For nested arrays and inputs
that exceed the declared limit, see [Convert numeric lists in READ](/dbms-v2/files/read/read-options/#typed-numeric-array).

## Read time columns {#read-time-columns}

{{< dbms_since "v9.0.0" >}}

Read local appointments as `LOCAL_TIMESTAMP`. Use DATETIME for readings with an offset.

[File column types](/dbms-v2/files/read/read-options/#file90)

### Check precision with COPY and READ {#check-precision-with-copy-and-read}

Use an unused writable server path on Standard Edition. Specify the same file in both statements.

```sql
COPY (SELECT TRUE AS b, DATE '2024-02-29' AS d, TIME '09:30:00.123456789' AS t,
             TIMESTAMP WITHOUT TIME ZONE '2024-02-29 09:30:00.123456789' AS l)
TO FILE '/tmp/mb90_round.parquet' FORMAT PARQUET;
SELECT b, d, t, l FROM READ('source=/tmp/mb90_round.parquet', 'format=parquet');
```

| b | d | t | l |
|---|---|---|---|
| true | 2024-02-29 | 09:30:00.123456789 | 2024-02-29 09:30:00.123456789 |

[Storage types by format](/dbms-v2/files/export/types/#file90)

If the local value in that file represents Seoul time, get the corresponding instant as follows.
The server displays DATETIME in the session time zone.

```sql
SELECT l, l AT TIME ZONE 'Asia/Seoul' AS measured_at
FROM READ('source=/tmp/mb90_round.parquet');
```

## Read field bytes as BINARY {#field-bytes}

Prepare the separate files from the [binary data exercise](/dbms-v2/files/read/#binary-lab)
and use `TO_HEX` to inspect the bytes.

```sql
SELECT TO_HEX(id)
FROM READ(
    '/srv/dfq/binary/samples/sensor.parquet', 'format=parquet',
    'type.id=BINARY'
);
```

String and binary values return just their contents. Integers, floating-point values, DATE, TIME
and supported TIMESTAMP values return the little-endian representation of the physical type. Even
logical INT8 and INT16 occupy 4 physical bytes. The INT16 value 123 in the example yields `7B000000`.

BOOLEAN, DECIMAL, INT96, nanosecond TIMESTAMP, FLOAT16 and FLOAT32 NaNs, and entire STRUCT, LIST and
MAP values are unsupported. Select a supported child field or omit the type.

## Read numeric arrays written by COPY {#read-copy-array}

This example uses a different input from the basic sensor sample in `/srv/dfq`. Run the following
COPY example first to create an array file in `/srv/export`. [Export and restore numeric arrays](/dbms-v2/files/export/formats/parquet/#array-export)

```sql
SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.parquet', 'format=parquet')
ORDER BY id;
```

READ restores the element type and upper bound recorded by Machbase.

## Errors and fixes {#errors-and-fixes}

### Unsupported option {#unsupported-option}

```sql
SELECT *
FROM READ('/srv/dfq/sensor.parquet',
 'format=parquet',
 'unknown_option=true');
```

Expect `INVALID_OPTION`. Remove `unknown_option` and check spelling and case in the [options table](#all-format-options).

[Download SQL for the error example](/assets/dbms-9.0/dfq/parquet/08.sql)

### Format or selection error {#format-or-selection-error}

```sql
SELECT *
FROM READ('/srv/dfq/bad.parquet',
 'format=parquet');
```

Expect a `CORRUPT_DATA` error. The `bad.parquet` sample is intentionally corrupt. Download the
original again or switch to a valid sample and retry the query.

[Download SQL for the error example](/assets/dbms-9.0/dfq/parquet/09.sql)

## All format options {#all-format-options}

| Option | Default | Allowed values and range | Role |
|---|---|---|---|
| `source.mode` | Unset | prefix | Discover Parquet objects under an S3 URI ending in `/` |
| `partitioning` | Unset | hive | Add S3 key=value path components under the prefix as string columns |
| `validate_columns` | all | all, projected | Use projected to validate only required columns in remote native reads |
| `sources` | Not specified | Comma-separated list. Use double quotes where needed. | Ordered file list. Do not combine with positional paths or `source`. |
| `names` | Not specified | A comma-separated list using CSV quoting | Names the output columns in source order |
| `type.*` | Not specified | VARCHAR,TEXT,SHORT,INTEGER,LONG,USHORT,UINTEGER,ULONG,FLOAT,DOUBLE,BOOLEAN,DECIMAL,NUMERIC,DATE,DATETIME,TIMESTAMP,TIME,JSON,BINARY,VARBINARY,LOCAL_TIMESTAMP | SQL type per column. Replace `*` with a column name. |
| `filename` | false | true / false | Add a column for the source filename |
| `parallel` | auto | auto,false | See supported combinations below |
| `on_error` | error | error | Only error is supported. The reader cannot skip invalid rows. |
| `union_by_name` | false | Only false is supported | Column matching across inputs. See the format-specific restrictions. |

See [common READ options](/dbms-v2/files/read/read-options/) for `mode`, `columns`, `target`, `row`, `field`, `project.*`, `column.*`, `source`,
and `raw`. Even when `parallel` is available, parallel execution depends on the format and input.
Check [`view=capabilities`](/dbms-v2/files/read/inspect/#inspect-by-task) for the operations supported
by this file.

## Precedence and allowed combinations {#precedence-and-allowed-combinations}

- `parallel` accepts only `auto` and `false`. Both settings run synchronously.
- `union_by_name=true` and `on_error=skip` are unsupported.
- When reading several files, the column names, order, logical types, nullability, and semantic
  metadata must all be identical.
- Selecting a nonexistent nested field raises an error. A declared child field yields SQL NULL when its parent is NULL.

To [read multiple files](/dbms-v2/files/read/multiple-files/#format-rules), list each URI using the same scheme. Globs apply only to plain paths.
Column names, order, types and nullability must match. `union_by_name=true` is unsupported.

## Type, structure and representation rules {#type-structure-and-representation-rules}

### Source types and SQL return types {#source-types-and-sql-return-types}

| Parquet/Arrow stored type | Default native SQL type | Canonical value in the envelope |
|---|---|---|
| BOOLEAN | BOOLEAN | JSON boolean |
| Signed 8/16-, 32-, and 64-bit integers | SHORT, INTEGER, LONG | Exact decimal string |
| Unsigned 8/16-, 32-, and 64-bit integers | USHORT, UINTEGER, ULONG | Exact decimal string |
| FLOAT16/FLOAT32, FLOAT64 | FLOAT, DOUBLE | JSON numbers for finite values. Strings `NaN`, `Infinity`, and `-Infinity` for nonfinite values. |
| STRING | VARCHAR | A UTF-8 string |
| BINARY and FIXED_LEN_BYTE_ARRAY | BINARY | A base64 string |
| DECIMAL | DECIMAL within the supported precision | Exact decimal string preserving scale |
| DATE | DATE | Exact tick count as a string in the original unit |
| TIMESTAMP and INT96 | DATETIME (UTC) / TIMESTAMP WITHOUT TIME ZONE | Exact tick count as a string in the original unit |
| TIME | TIME(9) | Exact tick count as a string in the original unit |
| STRUCT | JSON | An object |
| LIST | JSON | An array |
| MAP | JSON | Array of entries in the form `[{"key":...,"value":...},...]` |

Query Parquet files on the server with the SQL table function `READ()`. The default logical target
is `rows` and the default result uses native SQL columns.

Specify `format=parquet` or let the reader detect the format from the file contents, even when
the extension differs. Automatic detection checks the footer magic bytes and length as well as
the initial `PAR1` or `PARE`. A valid CSV file that happens to start with the same text is therefore
not mistaken for Parquet.

[Parquet on S3](/dbms-v2/files/read/remote-read/s3/#s3-parquet-multiple) supports object lists
and prefixes. HTTP(S) and S3 can use [partial reads](/dbms-v2/files/read/operations/#remote-read-spool)
under the documented conditions. This query does not support local Hive datasets, encrypted Parquet,
Arrow IPC or Feather. To write the results to a Parquet file, use [`COPY TO FILE … FORMAT PARQUET`](/dbms-v2/files/export/formats/parquet/).

Local paths are relative to the database server’s filesystem. Regular users need [directory or remote access](/dbms-v2/files/read/operations/)
to the source.

`list`, `schema` and `inspect` use the common READ result schemas and diagnostic formats. You can
also specify the `parquet.standard@1` profile.

Type definitions and metadata preserve the original type, nullability, precision, scale, time unit
and time zone.

- Read a dictionary using its stored value type.
- For an unknown extension type, use its supported storage type and preserve the original extension metadata.
- If that storage type cannot be represented safely either, the reader reports an error.

The structure is preserved.

- MAP keeps each key’s original type, entry order and duplicate keys without converting the map to an object.
- Nested fields are not flattened automatically, and their original names and case are preserved.

Native queries reject SQL names that are too long or collide when compared without case distinctions.
Rename the columns with `names=` or use envelope output.

SQL NULL is distinct from an empty string, empty BINARY, empty LIST and empty MAP.

Native FLOAT and DOUBLE preserve NaN, infinity and negative zero. The reader rejects bit patterns
the database reserves for NULL and values outside the supported range. It also rejects reserved
integer NULL values instead of returning them as ordinary numbers.

A TIMESTAMP with a time zone must fit the DATETIME range. To retrieve the original ticks, use an
envelope. A TIMESTAMP without a time zone preserves local time as stored.

A DECIMAL beyond the engine limits causes an error when preparing a default native query. The maximum
precision is 65 and the supported scale is 0–30.

For values beyond the limits, use an envelope or specify `type.amount=TEXT` or `type.amount=JSON`
to obtain an exact decimal representation. The original DECIMAL metadata remains separate from
the precision and scale of the explicit SQL return type.

Nested native JSON is subject to the SQL JSON cell size limit. To retrieve a larger nested value
as a native column, set `type.<column>=TEXT` on its top-level column.

The envelope, inspection and canonical raw paths also respect the statement’s working memory limit
and READ limits on depth and value size.

The way you specify files determines their order. Explicit lists follow argument order. Globs use
the sorted order prepared by READ.

If inconsistent schemas cause `SCHEMA_MISMATCH`, compare the columns in each file using [example 6](#example-6).
The reader does not automatically reorder columns, promote types or fill missing columns with NULL.

You can read up to 4,096 files. For multi-file reads with `source.consistency=strong`, the limit is 256.

Use the standard strict path syntax to select nested values. For field names that need quoting,
follow the READ path quoting rules.

With no target specified, stored raw returns the entire original file as bytes.

A logical cell can span compressed pages and several column chunks, so a contiguous stored byte
range may not exist. Raw extraction of a logical value uses canonical JSON. Distinguish logical
array indexes from physical file offsets.

The static package supports uncompressed input and compression in the Snappy, Gzip, Brotli, Zstd
and LZ4 families.

- LZO and encrypted files raise `UNSUPPORTED_FORMAT`.
- A corrupt footer or page raises `CORRUPT_DATA`.
- I/O, permission, cancellation and memory budget failures retain their original diagnostics.

A `strong` execution keeps its private snapshot until JOIN rescans finish.

A `best_effort` execution checks for source changes and cancellation before and after emitting
a row, even when the Arrow batch cache still contains the values.

<a id="dfe--copy"></a>

## Read the exported file back {#read-the-exported-file-back}

[COPY → PARQUET](/dbms-v2/files/export/formats/parquet/) · [Convert files with DFQ and DFE](/dbms-v2/files/export/conversion/)

## Related pages {#related-pages}

- [Checking structure and columns](/dbms-v2/files/read/inspect/)
- [Extract structured values and original bytes](/dbms-v2/files/read/extract/)
- [Privileges and operations](/dbms-v2/files/read/operations/)
