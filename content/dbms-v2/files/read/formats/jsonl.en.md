---
type: dbms-v2
title: Read JSONL files
weight: 40
toc: true
original: /dbms/dfq/formats/jsonl/
description: Aggregate events stored one per line and distinguish parent records from their array elements.
nextstep: files/export/formats/jsonl
---

{{< dbms_since "v9.0.0" >}}

If a device writes one event per line, use `format=jsonl` to parse each line independently. For
an indented document that spans multiple lines, use [JSON](/dbms-v2/files/read/formats/json/).

| Source file | Parent records and result rows |
|---|---|
| [sensor.jsonl](#example-1) | There are 5 nonempty lines, each yielding one row, for a total of 5 rows. |
| [wrapped.jsonl](#example-2) | One line contains an object with an `items` array. Expanding it with `records=items` yields 5 rows. |
| [Element list for one observation](#example-5) | Use `mode=elements` on just the first observation’s `items` to get one result per element. |

Check what each row represents. An array at the root of a line is not automatically expanded into
multiple rows.

A positive `sample_size` for remote JSONL infers the schema from the first few rows. Check whether
the sample covers fields found only in later records. See [Requests and results for a sample file](/dbms-v2/files/read/remote-read/ranges/#run)
to compare with aggregating all records.

## Prepare the exercise {#prepare-the-exercise}

Extract the [exercise files](/assets/dbms-v2/en/9.0/dfq/samples.zip) into an empty `/srv/dfq` directory
on the **DB server**. If you change the directory, replace `/srv/dfq` in the SQL as well. [Check the connection and permissions](/dbms-v2/files/read/getting-started/),
then run one statement at a time.

`sensor.jsonl` stores one observation per line. `wrapped.jsonl` is a single line with several observations
under the `items` key of an object. In the basic sensor sample, `id` runs from 1 to 5 and `v` is
10 times the ID. The IDs sum to 15 and the measurements to 150.

<a id="example-1"></a>

### 1. Numeric types and sequential execution {#1-numeric-types-and-sequential-execution}

Check the numeric sum with the default row mapping.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/sensor.jsonl', 'format=jsonl', 'type.id=LONG',
 'parallel=false') ;
```

| N | TOTAL |
| --- | --- |
| 5 | 150 |

1 row returned · [Download SQL](/assets/dbms-9.0/dfq/jsonl/01.sql)

## Find an example by task {#find-an-example-by-task}

| Purpose | Settings combined | Example |
|---|---|---|
| Numeric types with sequential execution | `format`, `type.id`, `parallel` | [Example 1](#example-1) |
| Select a nested array as rows | `format`, `records`, `type.id` | [Example 2](#example-2) |
| Project nested fields and array elements | `format`, `project.key`, `project.x`, `project.first`, `type.key` | [Example 3](#example-3) |
| Converting a date string explicitly | `format`, `type.day`, `dateformat.day`, `timezone` | [Example 4](#example-4) |
| Expand array elements from a parent row | `format`, `mode`, `target`, `row`, `field` | [Example 5](#example-5) |
| Preserving the source structure as an envelope | `format`, `columns`, `target`, `row`, `field` | [Example 6](#example-6) |
| Compression with whole-file schema inference | `format`, `compression`, `sample_size`, `parallel` | [Example 7](#example-7) |
| Selecting fields and adding the original row ordinal | `format`, `project.key`, `column.position`, `column.original_v` | [Example 8](#example-8) |

[All options](#all-format-options) · [Errors and fixes](#errors-and-fixes) · [Types and structure](#type-structure-and-representation-rules)
· [Extract bytes](#field-bytes) · [Restore arrays from COPY output](#read-copy-array)

Long results show only the first rows. The count refers to all rows returned.

## Combine options {#combine-options}

<a id="example-2"></a>

### 2. Select a nested array as rows {#2-select-a-nested-array-as-rows}

records expands an array inside an object into rows.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/wrapped.jsonl', 'format=jsonl', 'records=items',
 'type.id=LONG') ;
```

| N | TOTAL |
| --- | --- |
| 5 | 150 |

1 row returned · [Download SQL](/assets/dbms-9.0/dfq/jsonl/02.sql)

<a id="example-3"></a>

### 3. Project nested fields and array elements {#3-project-nested-fields-and-array-elements}

`pose.x` is an object field and `items[0]` is the first element of an array. They return 0.5 and
1 in the first row. For `type.key`, use the alias `key` rather than the original `id`.

```sql
SELECT key,x,first
FROM READ('/srv/dfq/sensor.jsonl', 'format=jsonl', 'project.key=id',
 'project.x=pose.x',
 'project.first=items[0]',
 'type.key=LONG') ORDER BY key LIMIT 3;
```

| key | x | first |
| --- | --- | --- |
| 1 | 0.5 | 1 |
| 2 | 1.0 | 2 |
| 3 | 1.5 | 3 |

3 rows returned · [Download SQL](/assets/dbms-9.0/dfq/jsonl/03.sql)

<a id="example-4"></a>

### 4. Convert date strings explicitly {#4-convert-date-strings-explicitly}

A date-like JSON string stays a string unless you request a conversion.

```sql
SELECT id,day
FROM READ('/srv/dfq/sensor.jsonl', 'format=jsonl', 'type.day=DATE',
 'dateformat.day=%Y-%m-%d',
 'timezone=UTC') LIMIT 3;
```

| id | day |
| --- | --- |
| 1 | 2026-11-01 09:00:00 |
| 2 | 2026-11-01 09:00:00 |
| 3 | 2026-11-01 09:00:00 |

3 rows returned · [Download SQL](/assets/dbms-9.0/dfq/jsonl/04.sql)

<a id="example-5"></a>

### 5. Expand array elements from one parent row {#5-expand-array-elements-from-one-parent-row}

row is the 0-based original parent row number, before WHERE is applied.

```sql
SELECT *
FROM READ('/srv/dfq/sensor.jsonl', 'format=jsonl', 'mode=elements',
 'target=rows',
 'row=0',
 'field=items') ;
```

The result has 2 rows with columns `_SOURCE`, `_TARGET`, `_ROW`, `_TIME_NS`, `_CLOCK`, `DATA`, `_META`, `_REFS`, `_ELEMENT`
and `_INDEX`.

2 rows returned · [Download SQL](/assets/dbms-9.0/dfq/jsonl/05.sql)

<a id="example-6"></a>

### 6. Preserve the original structure in an envelope {#6-preserve-the-original-structure-in-an-envelope}

Retrieve the selected logical structure in DATA in place of native columns.

```sql
SELECT DATA
FROM READ('/srv/dfq/sensor.jsonl', 'format=jsonl', 'columns=envelope',
 'target=rows',
 'row=0',
 'field=pose') ;
```

| DATA |
| --- |
| {"x":0.5} |

1 row returned · [Download SQL](/assets/dbms-9.0/dfq/jsonl/06.sql)

<a id="example-7"></a>

### 7. Compression and full-file schema inference {#7-compression-and-full-file-schema-inference}

Sampling the entire file can increase statement preparation time.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/sensor.jsonl.gz', 'format=jsonl', 'compression=gzip',
 'sample_size=-1',
 'parallel=false') ;
```

| N | TOTAL |
| --- | --- |
| 5 | 150 |

1 row returned · [Download SQL](/assets/dbms-9.0/dfq/jsonl/07.sql)

<a id="example-8"></a>

### 8. Select fields and add original row numbers {#8-select-fields-and-add-original-row-numbers}

project and column select values by paths into the original body.

```sql
SELECT key,position,original_v
FROM READ('/srv/dfq/sensor.jsonl', 'format=jsonl', 'project.key=id',
 'column.position=meta.row',
 'column.original_v=data.v') ORDER BY key LIMIT 3;
```

| key | position | original_v |
| --- | --- | --- |
| 1 | 0 | 10 |
| 2 | 1 | 20 |
| 3 | 2 | 30 |

3 rows returned · [Download SQL](/assets/dbms-9.0/dfq/jsonl/08.sql)

## Return a numeric array {#return-a-numeric-array}

Select a numeric list from each JSONL row. An empty list yields an empty array. A null yields SQL
NULL for the whole array. Specify the return type, for example `type.payload=DOUBLE[65536]`. For
nested arrays and inputs that exceed the declared limit, see [Convert numeric lists in READ](/dbms-v2/files/read/read-options/#typed-numeric-array).

## Read time columns {#read-time-columns}

{{< dbms_since "v9.0.0" >}}

Read local appointments as `LOCAL_TIMESTAMP`. Use DATETIME for readings with an offset.

[File column types](/dbms-v2/files/read/read-options/#file90)

### Check precision with COPY and READ {#check-precision-with-copy-and-read}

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

[Storage types by format](/dbms-v2/files/export/types/#file90)

## Read field bytes as BINARY {#field-bytes}

Prepare the separate files from the [binary data exercise](/dbms-v2/files/read/#binary-lab)
and use `TO_HEX` to inspect the bytes.

```sql
SELECT TO_HEX(n), TO_HEX(s), TO_HEX(v)
FROM READ(
    '/srv/dfq/binary/samples/tokens.jsonl', 'format=jsonl', 'type.n=BINARY',
    'type.s=BINARY', 'type.v=BINARY'
)
LIMIT 1;
```

The reader preserves number formatting, quotes and escape sequences in strings, and whitespace
inside objects and arrays. It removes whitespace outside keys and values. In the first row, `1.20e+3`, `""`
and `[1, 2]` yield `312E3230652B33`, `2222` and `5B312C20325D`, respectively. In the second row,
both null and missing fields yield SQL NULL.

UTF-8 reads the token directly. For CP949, Latin-1, and UTF-16, the decoded source text is re-encoded
in the same character set. UTF-16 retains the input byte order. If a character has several encodings,
the resulting bytes may differ from the original.

## Read numeric arrays written by COPY {#read-copy-array}

This example uses a different input from the basic sensor sample in `/srv/dfq`. Run the following
COPY example first to create an array file in `/srv/export`. [Export and restore numeric arrays](/dbms-v2/files/export/formats/jsonl/#array-export)

```sql
SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.jsonl', 'format=jsonl',
    'project.id=id', 'project.a=a',
    'type.a=DOUBLE[3]')
ORDER BY id;
```

Match the case of the exported field. Select it with `project.a=a` and supply the original element
type and upper bound with `type.a=DOUBLE[3]`.

## Errors and fixes {#errors-and-fixes}

### Unsupported option {#unsupported-option}

```sql
SELECT *
FROM READ('/srv/dfq/sensor.jsonl',
 'format=jsonl',
 'unknown_option=true');
```

Expect `INVALID_OPTION`. Remove `unknown_option` and check spelling and case in the [options table](#all-format-options).

[Download SQL for the error example](/assets/dbms-9.0/dfq/jsonl/09.sql)

### Format or selection error {#format-or-selection-error}

```sql
SELECT *
FROM READ('/srv/dfq/bad.jsonl',
 'format=jsonl');
```

Expect a `CORRUPT_DATA` error. The `bad.jsonl` sample is intentionally corrupt. Download the original
again or switch to a valid sample and retry the query.

[Download SQL for the error example](/assets/dbms-9.0/dfq/jsonl/10.sql)

## All format options {#all-format-options}

| Option | Default | Allowed values and range | Role |
|---|---|---|---|
| `parallel` | auto | auto,true,false | See supported combinations below |
| `threads` | Not specified | 1~32 | Maximum workers. Some formats may run sequentially. |
| `encoding` | auto | auto,utf-8,cp949,latin-1,utf-16 | Decodes the input characters strictly |
| `compression` | auto | auto,none,gzip,zstd | The compression format of the external file |
| `records` | Not specified | A logical field path | The JSON array path to expand into rows |
| `on_error` | error | error,skip | Handles recoverable conversion errors on complete rows. Other corruption still causes an error. |
| `union_by_name` | true | true / false | Column matching across inputs. See the format-specific restrictions. |
| `filename` | false | true / false | Add a column for the source filename |
| `sources` | Not specified | Comma-separated list. Use double quotes where needed. | Ordered file list. Do not combine with positional paths or `source`. |
| `sample_size` | -1 | See the format rules | A positive record count, or -1 for all |
| `max_record_bytes` | 67108864 | 1~9223372036854775807 | The decoded UTF-8 record byte limit |
| `type.*` | Not specified | VARCHAR,TEXT,LONG,ULONG,SHORT,INTEGER,USHORT,UINTEGER,FLOAT,DOUBLE,BOOLEAN,DECIMAL,NUMERIC,DATE,DATETIME,TIMESTAMP,TIME,JSON,LOCAL_TIMESTAMP | SQL type per column. Replace `*` with a column name. |
| `dateformat` | Not specified | See the format rules | The common date parsing format |
| `dateformat.*` | Not specified | See the format rules | A per-column date format, taking precedence over the common one |
| `timestampformat` | Not specified | See the format rules | The common timestamp parsing format |
| `timestampformat.*` | Not specified | See the format rules | A per-column timestamp format |
| `timezone` | UTC | See the format rules | UTC or a numeric offset. Named time zones are not accepted. |

See [common READ options](/dbms-v2/files/read/read-options/) for `mode`, `columns`, `target`, `row`, `field`, `project.*`, `column.*`, `source`,
and `raw`. Even when `parallel` is available, parallel execution depends on the format and input.
Check [`view=capabilities`](/dbms-v2/files/read/inspect/#inspect-by-task) for the operations supported
by this file.

## Precedence and allowed combinations {#precedence-and-allowed-combinations}

Apply records to the array in each parent line. The parent row number starts at 0 and ignores blank
lines. Physical line numbers in the source start at 1. Specify type and dateformat with output
column names. Both JSON null and missing keys yield SQL NULL in native output. Use envelope and
inspect to distinguish their original states.

To [read multiple files](/dbms-v2/files/read/multiple-files/#format-rules), list each URI using the same scheme. Globs apply only to plain paths.
The default `union_by_name=true` combines columns in the order keys first appear.

## Type, structure and representation rules {#type-structure-and-representation-rules}

### Row mapping in JSON and JSONL {#row-mapping-in-json-and-jsonl}

| Input | JSON | JSONL |
|---|---|---|
| Object | One row with the object’s keys as columns | One row for that line |
| Top-level array | One row per element | One row for the entire array on that line |
| Number, string, boolean, or null | One row | One row for that line |
| Blank line | Part of JSON whitespace | Does not count as a row |

Use the path on the server. Users other than SYS need READ access to the directory. Machbase detects
the format from the file contents. If the format is ambiguous, specify `'format=json'` or `'format=jsonl'`.
The `.ndjson` extension helps identify JSONL.

### How rows and columns are formed {#how-rows-and-columns-are-formed}

If every selected row is an object, each distinct key becomes a column. Keys appear in the order
first encountered across files, rows and object members. Missing keys and JSON null yield SQL NULL
in native results. If objects and other values occur together, one JSON column named `"VALUE"`
holds each entire value. The schema also reports a VALUE column when the result has no rows, as
for an empty array, or contains only empty objects.

A missing `records` path raises MISSING_VALUE. A null or a value other than an array raises CORRUPT_DATA.
An empty array yields 0 rows. When you explicitly expand records in JSON, parent_row is 0 for the
source document and child_index is the position in the array. In JSONL, parent_row counts parent
records from 0, ignoring blank lines. The physical line number start_line starts at 1 and includes
blank lines.

The reader infers types for automatic columns and specified project paths. Strings such as `"123"`
and strings resembling dates stay VARCHAR or TEXT. Numbers are represented exactly as LONG, ULONG
or DECIMAL. Incompatible mixed values and numbers beyond DECIMAL precision 65 or scale 30 remain
JSON. Different integer widths can also map to DECIMAL. Use explicit conversion for DOUBLE or FLOAT.
Automatic inference preserves reserved integer NULL values as DECIMAL. Explicitly requesting an
integer type that cannot represent a value raises an error.

Match `type.*`, `dateformat.*` and `timestampformat.*` to output column names. With project, specify
the output alias. For timezone, use UTC/Z or a numeric offset. Named time zones are unsupported.
Explicit conversions to nanosecond date and time values follow the engine’s range starting in 1970
after conversion to UTC. For earlier years, read the source as LONG or keep the original string.

The default `sample_size=-1` examines all records to infer the schema and types. Even a small LIMIT
can require a full scan during schema discovery. A positive setting such as `'sample_size=1000'`
restricts the sample. If a new key or an incompatible source type appears outside it, Machbase
reports SCHEMA_CHANGED at query time. Values that violate an explicit conversion rule such as DATE
produce a domain error, distinct from a schema change. Use READ_SQL from sniff to repeat the same
interpretation. For requests too large for a SQL cell, use READ_TOKEN.

By default, reading stops on the first error. You can use skip on a JSON array element with known
boundaries or on one JSONL line. If any child fails conversion during JSONL records expansion,
all children of that parent line are discarded. A single JSON root error, damaged record boundaries,
encoding problems, resource errors and cancellation still stop the read. DECODED_OFFSET counts
bytes in decoded UTF-8. It cannot locate a byte in the compressed file.

### Multiple files and common options {#multiple-files-and-common-options}

You can read multiple files of the same format and use globs. The default is union_by_name=true.
Setting it to false raises an error if key sets differ across files. Duplicate paths are forbidden.
If automatic detection finds both JSON and JSONL, use separate READ calls and combine them with
UNION ALL. The strong setting pins every file snapshot before the first result and allows up to
256 files. The regular source limit is 4096 files.

For JSON, the document target returns the entire root as a single value. JSONL consists of independent
records and does not support the document target. A JSON null in DATA is a valid JSON value distinct
from SQL NULL. The envelope metadata also distinguishes missing, null and present.

Ordinary strings map to VARCHAR or TEXT by size. Native JSON supports up to 32,768 bytes. Larger
structures or numbers and values with a NUL that native strings cannot represent cause an explicit
error. Use an envelope reference or raw extraction to read them. The envelope and canonical raw
output preserve the original numeric token with the JSON-specific encoding json_number_lexeme.

The default max_record_bytes is 67,108,864 bytes. Set a positive value to change it. Execution
limits such as MAX_QPX_MEM also restrict actual memory use. The limits are a nesting depth of 64,
a path size of 32 KiB and 4096 columns. The JSON rows reader processes large arrays element by
element without building a DOM for the entire file.

JSON and JSONL report rejects by original record. Locate the record with PATH, START_LINE and DECODED_OFFSET.
JSON currently leaves COLUMN_INDEX and COLUMN_NAME NULL in the shared result schema.

PATH in rejects identifies the location of a record in the source. This metadata uses a different
syntax from the input paths for `records=` and `project.*=`.

<a id="dfe--copy"></a>

## Read the exported file back {#read-the-exported-file-back}

[COPY → JSONL](/dbms-v2/files/export/formats/jsonl/) · [Convert files with DFQ and DFE](/dbms-v2/files/export/conversion/)

## Related pages {#related-pages}

- [Checking structure and columns](/dbms-v2/files/read/inspect/)
- [Extract structured values and original bytes](/dbms-v2/files/read/extract/)
- [Privileges and operations](/dbms-v2/files/read/operations/)
