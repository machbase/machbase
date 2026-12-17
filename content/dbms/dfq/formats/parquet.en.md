---
type: docs
title: '12.4.5 PARQUET'
weight: 50
toc: true
aliases:
  - /dbms-9.0/dfq/formats/parquet/
---

{{< dbms_since "v9.0.0" >}}

Queries while preserving the declared column types and nested STRUCT and LIST. The sample has 6
fields — id, v, label, day, pose, items — and 5 rows.

To [read multiple files](../../multiple-files/#format-rules), list each URI using the same scheme. Globs apply only to plain paths.
Column names, order, types and nullability must match. `union_by_name=true` is unsupported.

## Exercise Setup

Unpack [the exercise file bundle](/assets/dbms-9.0/dfq/samples.zip) into `/srv/dfq` on **the DB
server**.
If your path differs, replace `/srv/dfq` in the SQL with the actual server path. For connection and
privilege setup, see [Getting Started](../../getting-started/). Every SQL statement uses the same
input with no separate preparation command.
In the sensor sample id runs 1 to 5 and v is id×10, so COUNT=5, SUM(id)=15, and SUM(v)=150.
The LeRobot sample is separate from this sensor file.

## Read field bytes as BINARY {#field-bytes}

Use the separate [binary lab](../../#binary-lab) samples. Inspect the bytes with `TO_HEX`.

```sql
SELECT TO_HEX(id)
FROM READ(
    '/srv/dfq/binary/samples/sensor.parquet', 'format=parquet',
    'type.id=BINARY'
);
```

Strings and binary values return their contents. Integers, floats, DATE, TIME and supported
TIMESTAMP values use the physical type in little-endian order. Logical INT8 and INT16 both occupy
four bytes. Here INT16 value 123 yields `7B000000`.

BOOLEAN, DECIMAL, INT96, nanosecond TIMESTAMP, FLOAT16 and FLOAT32 NaNs, and entire STRUCT, LIST and
MAP values are unsupported. Select a supported child field or omit the type.

## Read numeric arrays written by COPY {#read-copy-array}

This query uses a separate input file. Create it with the linked COPY example first.
[Export and restore numeric arrays](../../../dfe/formats/parquet/#array-export)

```sql
SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.parquet', 'format=parquet')
ORDER BY id;
```

READ restores the element type and upper bound recorded by Machbase.

## Quick Lookup by Task

| Purpose | Settings combined | Example |
|---|---|---|
| The source declared types and aggregates | `format`, `parallel` | [Example 1](#example-1) |
| Projecting nested scalars | `format`, `project.key`, `project.x`, `project.first` | [Example 2](#example-2) |
| Specifying the file origin and the numeric carrier | `format`, `filename`, `type.id` | [Example 3](#example-3) |
| Querying several files of the same schema | `format`, `sources`, `parallel` | [Example 4](#example-4) |
| Preserving a NULL parent and the nested structure | `format`, `columns`, `target`, `row`, `field` | [Example 5](#example-5) |
| Checking the actual returned columns and types | `format`, `mode`, `view` | [Example 6](#example-6) |
| Expanding array elements | `format`, `mode`, `target`, `row`, `field` | [Example 7](#example-7) |

## All Format Options

| Option | Default | Allowed values and range | Role |
|---|---|---|---|
| `source.mode` | Unset | prefix | Discover Parquet objects under an S3 URI ending in `/` |
| `partitioning` | Unset | hive | Expose S3 prefix path keys and values as string columns |
| `validate_columns` | all | all, projected | Use projected to validate only required columns in remote native reads |
| `sources` | Not specified | A comma-separated list using CSV quoting | An ordered file list. Positional; must not be mixed with source |
| `names` | Not specified | A comma-separated list using CSV quoting | Names the output columns in source order |
| `type.*` | Not specified | VARCHAR,TEXT,SHORT,INTEGER,LONG,USHORT,UINTEGER,ULONG,FLOAT,DOUBLE,BOOLEAN,DECIMAL,NUMERIC,DATE,DATETIME,TIMESTAMP,TIME,JSON,BINARY,VARBINARY,LOCAL_TIMESTAMP | The SQL type per column. Put the column name in place of * |
| `filename` | false | true / false | Adds a column with the source file name |
| `parallel` | auto | auto,false | The execution policy. Check the supported combinations below |
| `on_error` | error | error | Only error is supported. Skipping error rows is not |
| `union_by_name` | false | Only false is supported | The column-combining policy across several inputs. Check the per-reader constraints below |

The common mode, columns, target, row, field, project, column, source, and raw settings apply
together with [the READ common options](../../read-options/). The value lists in the table above are
input formats; values restricted by the constraints below cannot be executed on that reader. In
particular, the registered value list of parallel does not imply actual parallel processing support.
For per-view detail, check inspect's options and capabilities as well.

## Precedence and Permitted Combinations

- `parallel` accepts only `auto` and `false`, and runs synchronously either way.
- `union_by_name=true` and `on_error=skip` are not supported.
- When reading several files, the column names, order, logical types, nullability, and semantic
  metadata must all be identical.
- Specifying a nested field that does not exist is an error. When the parent is NULL, by contrast, a
  declared child is SQL NULL.

## Option Combination Examples

<a id="example-1"></a>

### 1. The Source Declared Types and Aggregates

Uses the file's declared schema and internal compression.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/sensor.parquet', 'format=parquet', 'parallel=false') ;
```

Returned columns: `N`, `TOTAL`. Returned rows: 1.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| N | TOTAL |
| --- | --- |
| 5 | 150 |

[Download SQL](/assets/dbms-9.0/dfq/parquet/01.sql)

<a id="example-2"></a>

### 2. Projecting Nested Scalars

Selects fields of a declared STRUCT and LIST.

```sql
SELECT key,x,first
FROM READ('/srv/dfq/sensor.parquet', 'format=parquet', 'project.key=id',
 'project.x=pose.x',
 'project.first=items[0]') ORDER BY key LIMIT 3;
```

Returned columns: `key`, `x`, `first`. Returned rows: 3.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| key | x | first |
| --- | --- | --- |
| 1 | 0.5 | 1 |
| 2 | 1.0 | 2 |
| 3 | 1.5 | 3 |

[Download SQL](/assets/dbms-9.0/dfq/parquet/02.sql)

<a id="example-3"></a>

### 3. Specifying the File Origin and the Numeric Carrier

Avoids a name collision between the virtual filename column and an original column.

```sql
SELECT id,v,filename
FROM READ('/srv/dfq/sensor.parquet', 'format=parquet', 'filename=true',
 'type.id=LONG') LIMIT 3;
```

Returned columns: `id`, `v`, `filename`. Returned rows: 3.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| id | v | filename |
| --- | --- | --- |
| 1 | 10 | /srv/dfq/sensor.parquet |
| 2 | 20 | /srv/dfq/sensor.parquet |
| 3 | 30 | /srv/dfq/sensor.parquet |

[Download SQL](/assets/dbms-9.0/dfq/parquet/03.sql)

<a id="example-4"></a>

### 4. Querying Several Files of the Same Schema

The column names, order, types, nullability, and semantic metadata must match.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('format=parquet', 'sources=/srv/dfq/part-1.parquet,/srv/dfq/part-2.parquet',
 'parallel=false') ;
```

Returned columns: `N`, `TOTAL`. Returned rows: 1.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| N | TOTAL |
| --- | --- |
| 10 | 300 |

[Download SQL](/assets/dbms-9.0/dfq/parquet/04.sql)

<a id="example-5"></a>

### 5. Preserving a NULL Parent and the Nested Structure

Reads the selected object structure as DATA.

```sql
SELECT DATA
FROM READ('/srv/dfq/sensor.parquet', 'format=parquet', 'columns=envelope',
 'target=rows',
 'row=0',
 'field=pose') ;
```

Returned columns: `DATA`. Returned rows: 1.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| DATA |
| --- |
| {"x":0.5} |

[Download SQL](/assets/dbms-9.0/dfq/parquet/05.sql)

<a id="example-6"></a>

### 6. Checking the Actual Returned Columns and Types

This is READ's own result schema, not the expressions of the outer SELECT.

```sql
SELECT COLUMN_NAME,SQL_TYPE
FROM READ('/srv/dfq/sensor.parquet', 'format=parquet', 'mode=inspect',
 'view=columns') ORDER BY COLUMN_ORDINAL;
```

Returned columns: `COLUMN_NAME`, `SQL_TYPE`. Returned rows: 6.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| COLUMN_NAME | SQL_TYPE |
| --- | --- |
| id | LONG |
| v | LONG |
| label | TEXT |

[Download SQL](/assets/dbms-9.0/dfq/parquet/06.sql)

<a id="example-7"></a>

### 7. Expanding Array Elements

Expands the array of the selected parent row.

```sql
SELECT *
FROM READ('/srv/dfq/sensor.parquet', 'format=parquet', 'mode=elements',
 'target=rows',
 'row=0',
 'field=items') ;
```

Returned columns: `_SOURCE`, `_TARGET`, `_ROW`, `_TIME_NS`, `_CLOCK`, `DATA`, `_META`, `_REFS`, `_ELEMENT`, `_INDEX`. Returned rows: 2.

[Download SQL](/assets/dbms-9.0/dfq/parquet/07.sql)

## Errors and Resolutions

### Using an Unsupported Option

```sql
SELECT *
FROM READ('/srv/dfq/sensor.parquet',
 'format=parquet',
 'unknown_option=true');
```

Expected error: `INVALID_OPTION`. An unregistered option is not ignored but rejected with
INVALID_OPTION. Use the names in the option table.

[Download the error SQL](/assets/dbms-9.0/dfq/parquet/08.sql)

### A Format or Selection Predicate Error

```sql
SELECT *
FROM READ('/srv/dfq/bad.parquet',
 'format=parquet');
```

Expected error: `CORRUPT_DATA`. A corrupted file is not a normal empty result. Check the source
format and the file contents.

[Download the error SQL](/assets/dbms-9.0/dfq/parquet/09.sql)

## Detailed Rules for Types, Structure, and Representation

### Source Types and SQL Return Types

| Parquet/Arrow stored type | Default native SQL carrier | Canonical value in the envelope |
|---|---|---|
| BOOLEAN | BOOLEAN | JSON boolean |
| Signed 8/16-, 32-, and 64-bit integers | SHORT, INTEGER, LONG | An exact decimal string |
| Unsigned 8/16-, 32-, and 64-bit integers | USHORT, UINTEGER, ULONG | An exact decimal string |
| FLOAT16/FLOAT32, FLOAT64 | FLOAT, DOUBLE | A JSON number when finite, and the strings `NaN`, `Infinity`, or `-Infinity` when not |
| STRING | VARCHAR | A UTF-8 string |
| BINARY and FIXED_LEN_BYTE_ARRAY | BINARY | A base64 string |
| DECIMAL | A DECIMAL within the supported precision range | An exact decimal string preserving the scale |
| DATE | DATE | An exact tick string in the source unit |
| TIMESTAMP and INT96 | DATETIME (UTC) / TIMESTAMP WITHOUT TIME ZONE | An exact tick string in the source unit |
| TIME | TIME(9) | An exact tick string in the source unit |
| STRUCT | JSON | An object |
| LIST | JSON | An array |
| MAP | JSON | An array of `[{"key":...,"value":...},...]` entries |

Query a Parquet file on the server with the SQL table function `READ()`. The default logical target is
`rows` and the default data return is native SQL columns.

The format can be stated as `format=parquet` or detected automatically from the file content. It is
judged by content even when the extension differs. Auto detection does not look only at a leading
`PAR1` or `PARE` but also checks the footer magic and the length, so a perfectly good CSV that happens
to begin with the same string is not hijacked as Parquet.

[S3 Parquet](../../remote-read/s3/#s3-parquet-multiple) supports object lists and prefixes. HTTP(S) and S3 can use [partial reads](../../operations/#remote-read-spool). Local Hive datasets, Parquet writes, encrypted Parquet, Arrow IPC, and Feather are outside the supported scope.

Paths are relative to the server filesystem, not the client. A user other than SYS follows the same
directory grant policy as any other READ.

The internal bridge also reads only through an authorized source. It never opens a file name separately
to bypass the privilege check.

`list`, `schema`, and `inspect` use READ's current common result schema and diagnostic format. The
`parquet.standard@1` profile can also be stated explicitly.

The source type, nullability, precision, scale, time unit, and timezone are preserved in the type
definitions and the metadata.

- A dictionary is read as its stored value type.
- An unknown extension type is read as a storage type that can be supported, and the original
  extension metadata is preserved.
- When even that storage type cannot represent it safely, an error is returned.

The structure is left exactly as in the source.

- A MAP is not converted into an object. The keys' original types, the entry order, and duplicate keys
  are kept.
- Nested fields are not flattened automatically, and their original names and case are preserved.

So a native query is rejected when a SQL name is too long, or when names collide once case is ignored.
In that case rename with `names=` or use the envelope.

SQL NULL is distinguished from an empty string, an empty BINARY, an empty LIST, and an empty MAP.

A native FLOAT and DOUBLE keep NaN, infinity, and negative zero as they are. The bit patterns the DB
reserves for NULL, and values beyond the range, are rejected, however. A reserved integer NULL value
is likewise never returned quietly as an ordinary value.

Zoned timestamps follow DATETIME limits. Use the envelope for original ticks. Unzoned timestamps retain the local date and time.

A DECIMAL beyond the engine's limits is an error in the default native prepare. Precision is supported
up to 65 and scale from 0 to 30.

Read a value beyond the limits through the envelope, or receive it as an exact decimal representation
by stating `type.amount=TEXT` or `type.amount=JSON`. The source DECIMAL metadata and the precision and
scale of the stated SQL carrier are then kept separate from each other.

The SQL JSON cell size limit applies to a nested native JSON as it is. To receive a larger nested
value as native, state `type.<column>=TEXT` on that top-level column.

The envelope, exploration, and canonical raw paths also follow the statement's working memory and the
READ depth and value size limits.

The file order follows how it was specified. An explicit list keeps the argument order and a glob the
sort order the common READ prepared.

When the column names, order, logical types, nullability, or semantic metadata differ per file, it is
rejected as `SCHEMA_MISMATCH`. Names are not rearranged automatically, types are not promoted, and
missing columns are not filled with NULL.

The file count goes up to 4,096, and up to 256 when reading several files with
`source.consistency=strong`.

Select a nested value with the common strict path. A field name that needs quoting follows the usual
READ path quoting rules.

A stored raw with no target specified is the whole bytes of the source file.

An individual logical cell is stored scattered across compressed pages and several column chunks and
so cannot be provided as a contiguous stored byte range. The raw of a logical value uses canonical
JSON. Do not mix a logical array index with a physical file offset.

The static package includes uncompressed and the Snappy, Gzip, Brotli, Zstd, and LZ4 families.

- LZO and encrypted files are `UNSUPPORTED_FORMAT`.
- A corrupted footer or page is `CORRUPT_DATA`.
- I/O, permission, cancellation, and memory budget failures preserve their original diagnostics.

A `strong` execution holds its private snapshot until the JOIN rescans have finished.

A `best_effort` execution checks for source changes and for cancellation before and after emitting a
row, even when values remain in the Arrow batch cache.

## Related Documents

- [Checking structure and columns](../../inspect/)
- [Extracting structured values and raw text](../../extract/)
- [Privileges and operations](../../operations/)

## Returning a Numeric Array

Projecting a one-dimensional Parquet number LIST keeps the actual length and the element NULLs.
State the return type as, for example, `type.payload=DOUBLE[65536]`. For how a nested array or an
input beyond the declared bound is handled, see
[READ's numeric list conversion](../../read-options/#typed-numeric-array).

## DFE · COPY

[COPY → PARQUET](/dbms/dfe/formats/parquet/) · [13.8 Converting files with DFQ and DFE](/dbms/dfe/conversion/)

## Read time columns

{{< dbms_since "v9.0.0" >}}

Read local appointments as `LOCAL_TIMESTAMP`. Use DATETIME for readings with an offset.

[File column types](../../read-options/#file90)

### Check precision with COPY and READ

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

[Storage types by format](../../../dfe/types/#file90)

If the local value in that file refers to Seoul, recover its instant as follows. DATETIME displays
in the session zone.

```sql
SELECT l, l AT TIME ZONE 'Asia/Seoul' AS measured_at
FROM READ('source=/tmp/mb90_round.parquet');
```
