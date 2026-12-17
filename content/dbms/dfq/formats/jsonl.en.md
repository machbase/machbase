---
type: docs
title: '12.4.4 JSONL'
weight: 40
toc: true
aliases:
  - /dbms-9.0/dfq/formats/jsonl/
---

{{< dbms_since "v9.0.0" >}}

Reads each non-empty line as a parent record. A root array on one line does not become several rows
automatically; state the expansion with records.

To [read multiple files](../../multiple-files/#format-rules), list each URI using the same scheme. Globs apply only to plain paths.
The default `union_by_name=true` combines columns in the order keys first appear.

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
SELECT TO_HEX(n), TO_HEX(s), TO_HEX(v)
FROM READ(
    '/srv/dfq/binary/samples/tokens.jsonl', 'format=jsonl', 'type.n=BINARY',
    'type.s=BINARY', 'type.v=BINARY'
)
LIMIT 1;
```

Number spelling, string quotes and escapes, and internal whitespace in objects and arrays are
preserved. Keys and surrounding whitespace are excluded. In row one `1.20e+3`, `""` and `[1, 2]`
yield `312E3230652B33`, `2222` and `5B312C20325D`. The null and missing fields in row two yield SQL
NULL.

UTF-8 tokens are read directly. CP949, Latin-1 and UTF-16 tokens are re-encoded in their input
character set. UTF-16 retains input byte order. Characters with multiple encodings can yield
different bytes.

## Read numeric arrays written by COPY {#read-copy-array}

This query uses a separate input file. Create it with the linked COPY example first.
[Export and restore numeric arrays](../../../dfe/formats/jsonl/#array-export)

```sql
SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.jsonl', 'format=jsonl',
    'project.id=id', 'project.a=a',
    'type.a=DOUBLE[3]')
ORDER BY id;
```

Match the case of the exported field. Select it with `project.a=a` and supply the original element
type and upper bound with `type.a=DOUBLE[3]`.

## Quick Lookup by Task

| Purpose | Settings combined | Example |
|---|---|---|
| Numeric types with sequential execution | `format`, `type.id`, `parallel` | [Example 1](#example-1) |
| Selecting a nested array as rows | `format`, `records`, `type.id` | [Example 2](#example-2) |
| Projecting nested fields and array elements | `format`, `project.key`, `project.x`, `project.first`, `type.key` | [Example 3](#example-3) |
| Converting a date string explicitly | `format`, `type.day`, `dateformat.day`, `timezone` | [Example 4](#example-4) |
| Expanding the array elements of one parent row | `format`, `mode`, `target`, `row`, `field` | [Example 5](#example-5) |
| Preserving the source structure as an envelope | `format`, `columns`, `target`, `row`, `field` | [Example 6](#example-6) |
| Compression with whole-file schema inference | `format`, `compression`, `sample_size`, `parallel` | [Example 7](#example-7) |
| Selecting fields and adding the original row ordinal | `format`, `project.key`, `column.position`, `column.original_v` | [Example 8](#example-8) |

## All Format Options

| Option | Default | Allowed values and range | Role |
|---|---|---|---|
| `parallel` | auto | auto,true,false | The execution policy. Check the supported combinations below |
| `threads` | Not specified | 1~32 | The upper bound on workers. Some readers create no parallel workers |
| `encoding` | auto | auto,utf-8,cp949,latin-1,utf-16 | Decodes the input characters strictly |
| `compression` | auto | auto,none,gzip,zstd | The compression format of the external file |
| `records` | Not specified | A logical field path | The JSON array path to expand into rows |
| `on_error` | error | error,skip | How to handle conversion errors in recoverable, complete rows. Not a way to ignore corruption wholesale |
| `union_by_name` | true | true / false | The column-combining policy across several inputs. Check the per-reader constraints below |
| `filename` | false | true / false | Adds a column with the source file name |
| `sources` | Not specified | A comma-separated list using CSV quoting | An ordered file list. Positional; must not be mixed with source |
| `sample_size` | -1 | The string and type rules described below | A positive record count, or -1 for all |
| `max_record_bytes` | 67108864 | 1~9223372036854775807 | The decoded UTF-8 record byte limit |
| `type.*` | Not specified | VARCHAR,TEXT,LONG,ULONG,SHORT,INTEGER,USHORT,UINTEGER,FLOAT,DOUBLE,BOOLEAN,DECIMAL,NUMERIC,DATE,DATETIME,TIMESTAMP,TIME,JSON,LOCAL_TIMESTAMP | The SQL type per column. Put the column name in place of * |
| `dateformat` | Not specified | The string and type rules described below | The common date parsing format |
| `dateformat.*` | Not specified | The string and type rules described below | A per-column date format, taking precedence over the common one |
| `timestampformat` | Not specified | The string and type rules described below | The common timestamp parsing format |
| `timestampformat.*` | Not specified | The string and type rules described below | A per-column timestamp format |
| `timezone` | UTC | The string and type rules described below | UTC or a numeric offset. Name-based zones are excluded |

The common mode, columns, target, row, field, project, column, source, and raw settings apply
together with [the READ common options](../../read-options/). The value lists in the table above are
input formats; values restricted by the constraints below cannot be executed on that reader. In
particular, the registered value list of parallel does not imply actual parallel processing support.
For per-view detail, check inspect's options and capabilities as well.

## Precedence and Permitted Combinations

records applies to the array of each parent line. The parent row, excluding blank lines, is 0-based,
while the physical source line number is 1-based. type and dateformat are specified on the output
column names. A JSON null and an absent key are both SQL NULL in native, and the original state is
distinguished through the envelope and inspect.

## Option Combination Examples

<a id="example-1"></a>

### 1. Numeric Types with Sequential Execution

Checks the numeric sum under the default row mapping.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/sensor.jsonl', 'format=jsonl', 'type.id=LONG',
 'parallel=false') ;
```

Returned columns: `N`, `TOTAL`. Returned rows: 1.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| N | TOTAL |
| --- | --- |
| 5 | 150 |

[Download SQL](/assets/dbms-9.0/dfq/jsonl/01.sql)

<a id="example-2"></a>

### 2. Selecting a Nested Array as Rows

records expands an array inside an object into rows.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/wrapped.jsonl', 'format=jsonl', 'records=items',
 'type.id=LONG') ;
```

Returned columns: `N`, `TOTAL`. Returned rows: 1.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| N | TOTAL |
| --- | --- |
| 5 | 150 |

[Download SQL](/assets/dbms-9.0/dfq/jsonl/02.sql)

<a id="example-3"></a>

### 3. Projecting Nested Fields and Array Elements

Distinguishes the roles of a nested path and an output alias.

```sql
SELECT key,x,first
FROM READ('/srv/dfq/sensor.jsonl', 'format=jsonl', 'project.key=id',
 'project.x=pose.x',
 'project.first=items[0]',
 'type.key=LONG') ORDER BY key LIMIT 3;
```

Returned columns: `key`, `x`, `first`. Returned rows: 3.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| key | x | first |
| --- | --- | --- |
| 1 | 0.5 | 1 |
| 2 | 1.0 | 2 |
| 3 | 1.5 | 3 |

[Download SQL](/assets/dbms-9.0/dfq/jsonl/03.sql)

<a id="example-4"></a>

### 4. Converting a Date String Explicitly

A JSON string does not become a date automatically, however much it looks like one.

```sql
SELECT id,day
FROM READ('/srv/dfq/sensor.jsonl', 'format=jsonl', 'type.day=DATE',
 'dateformat.day=%Y-%m-%d',
 'timezone=UTC') LIMIT 3;
```

Returned columns: `id`, `day`. Returned rows: 3.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| id | day |
| --- | --- |
| 1 | 2026-11-01 09:00:00 |
| 2 | 2026-11-01 09:00:00 |
| 3 | 2026-11-01 09:00:00 |

[Download SQL](/assets/dbms-9.0/dfq/jsonl/04.sql)

<a id="example-5"></a>

### 5. Expanding the Array Elements of One Parent Row

row is the 0-based original parent row number, before WHERE is applied.

```sql
SELECT *
FROM READ('/srv/dfq/sensor.jsonl', 'format=jsonl', 'mode=elements',
 'target=rows',
 'row=0',
 'field=items') ;
```

Returned columns: `_SOURCE`, `_TARGET`, `_ROW`, `_TIME_NS`, `_CLOCK`, `DATA`, `_META`, `_REFS`, `_ELEMENT`, `_INDEX`. Returned rows: 2.

[Download SQL](/assets/dbms-9.0/dfq/jsonl/05.sql)

<a id="example-6"></a>

### 6. Preserving the Source Structure as an Envelope

Receives the selected logical structure as DATA instead of native columns.

```sql
SELECT DATA
FROM READ('/srv/dfq/sensor.jsonl', 'format=jsonl', 'columns=envelope',
 'target=rows',
 'row=0',
 'field=pose') ;
```

Returned columns: `DATA`. Returned rows: 1.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| DATA |
| --- |
| {"x":0.5} |

[Download SQL](/assets/dbms-9.0/dfq/jsonl/06.sql)

<a id="example-7"></a>

### 7. Compression with Whole-File Schema Inference

A whole-file sample can increase the prepare cost.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/sensor.jsonl.gz', 'format=jsonl', 'compression=gzip',
 'sample_size=-1',
 'parallel=false') ;
```

Returned columns: `N`, `TOTAL`. Returned rows: 1.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| N | TOTAL |
| --- | --- |
| 5 | 150 |

[Download SQL](/assets/dbms-9.0/dfq/jsonl/07.sql)

<a id="example-8"></a>

### 8. Selecting Fields and Adding the Original Row Ordinal

project and column select values by paths into the original body.

```sql
SELECT key,position,original_v
FROM READ('/srv/dfq/sensor.jsonl', 'format=jsonl', 'project.key=id',
 'column.position=meta.row',
 'column.original_v=data.v') ORDER BY key LIMIT 3;
```

Returned columns: `key`, `position`, `original_v`. Returned rows: 3.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| key | position | original_v |
| --- | --- | --- |
| 1 | 0 | 10 |
| 2 | 1 | 20 |
| 3 | 2 | 30 |

[Download SQL](/assets/dbms-9.0/dfq/jsonl/08.sql)

## Errors and Resolutions

### Using an Unsupported Option

```sql
SELECT *
FROM READ('/srv/dfq/sensor.jsonl',
 'format=jsonl',
 'unknown_option=true');
```

Expected error: `INVALID_OPTION`. An unregistered option is not ignored but rejected with
INVALID_OPTION. Use the names in the option table.

[Download the error SQL](/assets/dbms-9.0/dfq/jsonl/09.sql)

### A Format or Selection Predicate Error

```sql
SELECT *
FROM READ('/srv/dfq/bad.jsonl',
 'format=jsonl');
```

Expected error: `CORRUPT_DATA`. A corrupted file is not a normal empty result. Check the source
format and the file contents.

[Download the error SQL](/assets/dbms-9.0/dfq/jsonl/10.sql)

## Detailed Rules for Types, Structure, and Representation

### Row Mapping in JSON and JSONL

| Input | JSON | JSONL |
|---|---|---|
| An object | One row, with the object's keys as columns | That line is one row |
| A top-level array | One row per element | The whole array on that line is one row |
| A number, string, bool, or null | One row | That line is one row |
| A blank line | Part of JSON whitespace | Not counted as a row |

Use a server file path. A user other than SYS must be granted the usual READ directory privileges.
The format is detected from the content, and when the verdict is ambiguous state `'format=json'` or
`'format=jsonl'`. `.ndjson` is an extension hint for JSONL.

### The Rules That Form Rows and Columns

When every selected row is an object, the columns are formed by merging all the keys. The key order is
the order of first appearance across the file, the rows, and the object members. An absent key and a
JSON null are SQL NULL in a native result.
When objects are mixed with other values, the whole value is returned as a single `"VALUE"` JSON
column.
When the result is 0 rows, as with an empty array, or holds only empty objects, it is also described
with a VALUE column.

An absent `records` path is a MISSING_VALUE, and a null or a non-array value is CORRUPT_DATA.
An empty array gives 0 rows. Under JSON's explicit records expansion, the parent_row of the original
document is 0 and child_index is the array ordinal. JSONL's parent_row is the 0-based ordinal of the
parent records, excluding blank lines. start_line is the 1-based physical line number in the source,
including blank lines.

The types of the automatic columns and of the stated project paths are inferred. A string such as
`"123"`, or one that merely looks like a date, stays a VARCHAR or TEXT as it is. Numbers are
represented exactly as LONG, ULONG, or DECIMAL, while incompatible mixed values and numbers beyond
DECIMAL precision 65 and scale 30 are preserved as JSON. A combination of different integer widths can
also be merged into DECIMAL.
DOUBLE and FLOAT are used for an explicit conversion. A reserved integer NULL value is preserved as
DECIMAL under automatic inference, and it is an error when that integer type was stated explicitly and
cannot represent it.

Match the names in `type.*`, `dateformat.*`, and `timestampformat.*` to the output column names.
When using project, state the output alias rather than the source path. timezone is UTC/Z or a numeric
offset; name-based zones are not supported.
An explicit date or timestamp conversion follows the engine's existing nanosecond time range, which
begins in 1970 after conversion to UTC.
Read data from earlier years as a LONG or as the source string.

The default `sample_size=-1` examines every record to decide the structure and the types. So even with
a small LIMIT, the initial structure discovery can read the whole file. Reducing it to a positive
value, as in `'sample_size=1000'`, means a new key or an incompatible source type outside the sample
is reported during execution as SCHEMA_CHANGED.
A value that does not satisfy a stated conversion rule, such as DATE, is treated as a domain error,
distinct from a change in the type structure.
The same interpretation can be replayed with sniff's READ_SQL, and a request too large for the SQL
cell limit uses READ_TOKEN.

The default is to abort immediately on an error. skip applies to a JSON array element or a single
JSONL line whose boundaries are confirmed. Under JSONL's records expansion, a conversion failure in
even one child excludes every child of that parent line. An error in a single JSON root, a structure
with broken boundaries, and encoding, resource, and cancellation errors are not hidden by skip.
DECODED_OFFSET is based on the decoded UTF-8 and must not be read as a stored byte position in a
compressed file.

### Several Files and the Common Options

Several files of the same format, and globs, are supported. The default is union_by_name=true, while
false is an error when the key sets differ per file. Duplicate paths are not permitted. When JSON and
JSONL are mixed in a single auto call, use separate READs with UNION ALL. strong pins the snapshots of
every file before the first result, up to 256 files. The ordinary source set limit is 4096 files.

JSON's document target provides the whole root as a single value. JSONL is not a single document and
so does not support a document target. A JSON null in DATA is a valid JSON value and is distinguished
from SQL NULL. The envelope metadata distinguishes missing, null, and present as well.

An ordinary string uses VARCHAR or TEXT according to its size. A native JSON goes up to 32,768 bytes,
and a structure beyond that, or a value containing a NUL that no number or native string can
represent, uses an explicit error together with an envelope reference or a raw extraction path. The
source number token is kept in the envelope and in the canonical raw, and the JSON-only encoding is
json_number_lexeme.

The default max_record_bytes is 67,108,864 bytes and can be changed to any positive value. The actual
memory is also bounded by execution budgets such as MAX_QPX_MEM. Limits of nesting depth 64, path
32 KiB, and 4096 columns apply. A large array in JSON rows is read element by element rather than by
building a DOM of the whole file.

The rejects of JSON and JSONL are per source record. Locate them with PATH, START_LINE, and
DECODED_OFFSET. The COLUMN_INDEX and COLUMN_NAME of the common result are not provided by JSON at
present and are NULL.

The PATH in rejects is metadata that marks a record's position in the source. Distinguish it from the
input path syntax of `records=` and `project.*=`.


## Related Documents

- [Checking structure and columns](../../inspect/)
- [Extracting structured values and raw text](../../extract/)
- [Privileges and operations](../../operations/)

## Returning a Numeric Array

Projects the number list of each JSONL row. An empty list is an empty array, and a null value is SQL
NULL for the whole array.
State the return type as, for example, `type.payload=DOUBLE[65536]`. For how a nested array or an
input beyond the declared bound is handled, see
[READ's numeric list conversion](../../read-options/#typed-numeric-array).

## DFE · COPY

[COPY → JSONL](/dbms/dfe/formats/jsonl/) · [13.8 Converting files with DFQ and DFE](/dbms/dfe/conversion/)

## Read time columns

{{< dbms_since "v9.0.0" >}}

Read local appointments as `LOCAL_TIMESTAMP`. Use DATETIME for readings with an offset.

[File column types](../../read-options/#file90)

### Check precision with COPY and READ

Use an unused writable server path on Standard Edition. Specify the same file in both statements.

```sql
COPY (SELECT TRUE AS b, DATE '2024-02-29' AS d, TIME '09:30:00.123456789' AS t,
             TIMESTAMP WITHOUT TIME ZONE '2024-02-29 09:30:00.123456789' AS l)
TO FILE '/tmp/mb90_round.jsonl' FORMAT JSONL;
SELECT b, d, t, l FROM READ('source=/tmp/mb90_round.jsonl', 'format=jsonl',
    'type.b=BOOLEAN','type.d=DATE','type.t=TIME','type.l=LOCAL_TIMESTAMP');
```

| b | d | t | l |
|---|---|---|---|
| true | 2024-02-29 | 09:30:00.123456789 | 2024-02-29 09:30:00.123456789 |

[Storage types by format](../../../dfe/types/#file90)
