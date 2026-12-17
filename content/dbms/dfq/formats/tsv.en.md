---
type: docs
title: '12.4.2 TSV'
weight: 20
toc: true
aliases:
  - /dbms-9.0/dfq/formats/tsv/
---

{{< dbms_since "v9.0.0" >}}

Reads tab-separated input as an independent TSV format. The delimiter is fixed to the tab, and CSV's
other delimiter options do not carry over.

To [read multiple files](../../multiple-files/#format-rules), list each URI using the same scheme. Globs apply only to plain paths.
To align columns by header name, set both `header=true` and `union_by_name=true`.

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
SELECT TO_HEX(id), TO_HEX(s)
FROM READ(
    '/srv/dfq/binary/samples/tokens.tsv', 'format=tsv', 'header=true',
    'type.id=BINARY', 'type.s=VARBINARY'
);
```

NULL options apply first. Bytes include quotes and escapes but exclude delimiters and line endings.
`001` yields `303031` and `"a""b"` yields `226122226222`.

UTF-8 tokens are read directly. CP949, Latin-1 and UTF-16 tokens are re-encoded in their input
character set. UTF-16 retains input byte order. Characters with multiple encodings can yield
different bytes.

## Read numeric arrays written by COPY {#read-copy-array}

This query uses a separate input file. Create it with the linked COPY example first.
[Export and restore numeric arrays](../../../dfe/formats/tsv/#array-export)

```sql
SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.tsv', 'format=tsv',
    'header=true', 'null_values=NULL',
    'project.id=id', 'project.a=a',
    'type.a=DOUBLE[3]')
ORDER BY id;
```

Match the case of the exported field. Select it with `project.a=a` and supply the original element
type and upper bound with `type.a=DOUBLE[3]`.

## Quick Lookup by Task

| Purpose | Settings combined | Example |
|---|---|---|
| Pinning the header and numeric types | `format`, `header`, `type.id`, `type.v` | [Example 1](#example-1) |
| Naming columns and types without a header | `format`, `header`, `names`, `type.id`, `type.v` | [Example 2](#example-2) |
| Specifying a date format and the whole sample | `format`, `type.day`, `dateformat.day`, `sample_size` | [Example 3](#example-3) |
| Selecting fields and typing aliases | `format`, `project.key`, `project.reading`, `type.id` | [Example 4](#example-4) |
| Adding the file and physical line to the original columns | `format`, `column.source_file`, `column.line_no` | [Example 5](#example-5) |
| Combining several files by name | `format`, `sources`, `union_by_name`, `filename` | [Example 6](#example-6) |
| Querying gzip with fixed types | `format`, `compression`, `type.v`, `parallel` | [Example 7](#example-7) |
| Specifying TEXT with memory and the return type in mind | `format`, `type.label`, `auto_detect`, `header` | [Example 8](#example-8) |
| Combining the decimal point, thousands separator, and explicit types | `format`, `header`, `type.id`, `type.v`, `decimal_separator`, `thousands` | [Example 9](#example-9) |
| Combining NULL markers, quoted NULLs, and missing fields | `format`, `header`, `type.id`, `type.v`, `type.label`, `null_values`, `allow_quoted_nulls`, `null_padding`, `force_not_null` | [Example 10](#example-10) |
| Combining comments, skipped leading lines, and types without a header | `format`, `skip`, `comment`, `header`, `names`, `all_varchar`, `type.v` | [Example 11](#example-11) |

## All Format Options

| Option | Default | Allowed values and range | Role |
|---|---|---|---|
| `parallel` | auto | auto,true,false | The execution policy. Check the supported combinations below |
| `threads` | Not specified | 1~32 | The upper bound on workers. Some readers create no parallel workers |
| `header` | true | true / false | Uses the first logical record as the header |
| `names` | Not specified | A comma-separated list using CSV quoting | Names the output columns in source order |
| `delimiter` | Tab (fixed) | The string and type rules described below | A single delimiter character. TSV is fixed to the tab |
| `encoding` | auto | auto,utf-8,cp949,latin-1,utf-16 | Decodes the input characters strictly |
| `null_values` | Empty | A comma-separated list using CSV quoting | The list of exactly matching unquoted NULL markers |
| `type.*` | Not specified | string,int64,uint64,float64,bool,int16,int32,uint16,uint32,float32,VARCHAR,LONG,BIGINT,ULONG,UBIGINT,SHORT,SMALLINT,INTEGER,INT,USHORT,USMALLINT,UINTEGER,FLOAT,REAL,DOUBLE,BOOLEAN,DECIMAL,NUMERIC,date,datetime,TIMESTAMP,TIME,TEXT | The SQL type per column. Put the column name in place of * |
| `auto_detect` | true | true / false | Infers the header, delimiter, and types |
| `all_varchar` | false | true / false | Uses VARCHAR instead of inferred types. An explicit type takes precedence |
| `sample_size` | 20480 | The string and type rules described below | A positive record count, or -1 for all |
| `quote` | Double quote | The string and type rules described below | The quoting character. An empty value disables quoting |
| `escape` | Double quote | The string and type rules described below | The escape character. An empty value disables escaping |
| `dateformat` | Not specified | The string and type rules described below | The common date parsing format |
| `dateformat.*` | Not specified | The string and type rules described below | A per-column date format, taking precedence over the common one |
| `timestampformat.*` | Not specified | The string and type rules described below | A per-column timestamp format |
| `timestampformat` | Not specified | The string and type rules described below | The common timestamp parsing format |
| `timezone` | UTC | The string and type rules described below | UTC or a numeric offset. Name-based zones are excluded |
| `auto_type_candidates` | Not specified | A comma-separated list using CSV quoting | The candidate set for type inference. The string fallback is separate |
| `on_error` | error | error,skip | How to handle conversion errors in recoverable, complete rows. Not a way to ignore corruption wholesale |
| `null_padding` | false | true / false | Fills missing trailing fields with SQL NULL |
| `allow_quoted_nulls` | false | true / false | Applies NULL markers inside quoted fields too |
| `force_not_null` | Not specified | A comma-separated list using CSV quoting | Columns whose present value is not turned into NULL even when it matches a NULL marker |
| `decimal_separator` | . | The string and type rules described below | The numeric decimal point character |
| `thousands` | Not specified | The string and type rules described below | The numeric thousands separator character |
| `comment` | Not specified | The string and type rules described below | The comment start character on an unquoted physical line |
| `skip` | 0 | 0~9223372036854775807 | The number of physical lines to skip before header detection |
| `strict_mode` | true | true / false | Strict handling of malformed quoting |
| `compression` | auto | auto,none,gzip,zstd | The compression format of the external file |
| `sources` | Not specified | A comma-separated list using CSV quoting | An ordered file list. Positional; must not be mixed with source |
| `union_by_name` | false | true / false | The column-combining policy across several inputs. Check the per-reader constraints below |
| `filename` | false | true / false | Adds a column with the source file name |

The common mode, columns, target, row, field, project, column, source, and raw settings apply
together with [the READ common options](../../read-options/). The value lists in the table above are
input formats; values restricted by the constraints below cannot be executed on that reader. In
particular, the registered value list of parallel does not imply actual parallel processing support.
For per-view detail, check inspect's options and capabilities as well.

## Precedence and Permitted Combinations

- `delimiter` is fixed to the tab.
- `names` is used together with `header=false`.
- `type.*` is specified on the **source input** column names.
- A stated option takes precedence over automatic inference.

An input that must be read with a delimiter other than the tab uses `format=csv` rather than TSV.

## Option Combination Examples

<a id="example-1"></a>

### 1. Pinning the Header and Numeric Types

States the header explicitly and computes the numeric sum exactly.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/sensor.tsv', 'format=tsv', 'header=true',
 'type.id=LONG',
 'type.v=LONG') ;
```

Returned columns: `N`, `TOTAL`. Returned rows: 1.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| N | TOTAL |
| --- | --- |
| 5 | 150 |

[Download SQL](/assets/dbms-9.0/dfq/tsv/01.sql)

<a id="example-2"></a>

### 2. Naming Columns and Types without a Header

Preserves the first row of a headerless input as data.

```sql
SELECT id,v
FROM READ('/srv/dfq/no-header.tsv', 'format=tsv', 'header=false',
 'names=id,v,label,day',
 'type.id=LONG',
 'type.v=LONG') ORDER BY id LIMIT 3;
```

Returned columns: `id`, `v`. Returned rows: 3.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| id | v |
| --- | --- |
| 1 | 10 |
| 2 | 20 |
| 3 | 30 |

[Download SQL](/assets/dbms-9.0/dfq/tsv/02.sql)

<a id="example-3"></a>

### 3. Specifying a Date Format and the Whole Sample

Converts the date with a stated format instead of leaving it a string.

```sql
SELECT id,day
FROM READ('/srv/dfq/sensor.tsv', 'format=tsv', 'type.day=DATE',
 'dateformat.day=%Y-%m-%d',
 'sample_size=-1') LIMIT 3;
```

Returned columns: `id`, `day`. Returned rows: 3.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| id | day |
| --- | --- |
| 1 | 2026-11-01 09:00:00 |
| 2 | 2026-11-01 09:00:00 |
| 3 | 2026-11-01 09:00:00 |

[Download SQL](/assets/dbms-9.0/dfq/tsv/03.sql)

<a id="example-4"></a>

### 4. Selecting Fields and Typing Aliases

CSV and TSV use the source input column names in type, while project sets the output aliases.

```sql
SELECT key,reading
FROM READ('/srv/dfq/sensor.tsv', 'format=tsv', 'project.key=id',
 'project.reading=v',
 'type.id=LONG') ORDER BY key LIMIT 3;
```

Returned columns: `key`, `reading`. Returned rows: 3.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| key | reading |
| --- | --- |
| 1 | 10 |
| 2 | 20 |
| 3 | 30 |

[Download SQL](/assets/dbms-9.0/dfq/tsv/04.sql)

<a id="example-5"></a>

### 5. Adding the File and Physical Line to the Original Columns

The logical row and the physical line number can differ because of quoted newlines and the header.

```sql
SELECT id,source_file,line_no
FROM READ('/srv/dfq/sensor.tsv', 'format=tsv', 'column.source_file=meta.source',
 'column.line_no=meta.csv.start_line') LIMIT 3;
```

Returned columns: `id`, `source_file`, `line_no`. Returned rows: 3.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| id | source_file | line_no |
| --- | --- | --- |
| 1 | /srv/dfq/sensor.tsv | 2 |
| 2 | /srv/dfq/sensor.tsv | 3 |
| 3 | /srv/dfq/sensor.tsv | 4 |

[Download SQL](/assets/dbms-9.0/dfq/tsv/05.sql)

<a id="example-6"></a>

### 6. Combining Several Files by Name

Do not use source and sources together.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('format=tsv', 'sources=/srv/dfq/part-1.tsv,/srv/dfq/part-2.tsv',
 'union_by_name=true',
 'filename=true') ;
```

Returned columns: `N`, `TOTAL`. Returned rows: 1.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| N | TOTAL |
| --- | --- |
| 10 | 300 |

[Download SQL](/assets/dbms-9.0/dfq/tsv/06.sql)

<a id="example-7"></a>

### 7. Querying gzip with Fixed Types

States how to parse the compressed input and the numeric types, and runs sequentially.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/sensor.tsv.gz', 'format=tsv', 'compression=gzip',
 'type.v=LONG',
 'parallel=false') ;
```

Returned columns: `N`, `TOTAL`. Returned rows: 1.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| N | TOTAL |
| --- | --- |
| 5 | 150 |

[Download SQL](/assets/dbms-9.0/dfq/tsv/07.sql)

<a id="example-8"></a>

### 8. Specifying TEXT with Memory and the Return Type in Mind

An explicit TEXT takes precedence over auto-detection. LENGTH is a byte length.

```sql
SELECT id,LENGTH(label) AS BYTES
FROM READ('/srv/dfq/sensor.tsv', 'format=tsv', 'type.label=TEXT',
 'auto_detect=false',
 'header=true') LIMIT 3;
```

Returned columns: `id`, `BYTES`. Returned rows: 3.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| id | BYTES |
| --- | --- |
| 1 | 8 |
| 2 | 8 |
| 3 | 8 |

[Download SQL](/assets/dbms-9.0/dfq/tsv/08.sql)

<a id="example-9"></a>

### 9. Combining the Decimal Point, Thousands Separator, and Explicit Types

Specifies the delimiter and the numeric decimal point and thousands separator characters separately.
The thousands separator follows a strict three-digit grouping rule.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/locale.tsv',
 'format=tsv',
 'header=true',
 'type.id=LONG',
 'type.v=DOUBLE',
 'decimal_separator=,
 ',
 'thousands=.');
```

Returned columns: `N`, `TOTAL`. Returned rows: 1.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| N | TOTAL |
| --- | --- |
| 2 | 3234.75 |

[Download SQL](/assets/dbms-9.0/dfq/tsv/09.sql)

<a id="example-10"></a>

### 10. Combining NULL Markers, Quoted NULLs, and Missing Fields

Reads both unquoted and quoted NULLs as markers, and fills the missing label of a short last row with
SQL NULL as well. It is distinguished from a genuinely empty string.

```sql
SELECT id,label
FROM READ('/srv/dfq/nulls.tsv',
 'format=tsv',
 'header=true',
 'type.id=LONG',
 'type.v=LONG',
 'type.label=TEXT',
 'null_values=NULL',
 'allow_quoted_nulls=true',
 'null_padding=true',
 'force_not_null=id') ORDER BY id;
```

Returned columns: `id`, `label`. Returned rows: 3.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| id | label |
| --- | --- |
| 1 | NULL |
| 2 | NULL |
| 3 | NULL |

[Download SQL](/assets/dbms-9.0/dfq/tsv/10.sql)

<a id="example-11"></a>

### 11. Combining Comments, Skipped Leading Lines, and Types without a Header

Skips the first physical line and excludes comment lines. The rest is read as strings, with only v
pinned to an explicit LONG.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/comments.tsv',
 'format=tsv',
 'skip=1',
 'comment=#',
 'header=false',
 'names=id,v,label',
 'all_varchar=true',
 'type.v=LONG');
```

Returned columns: `N`, `TOTAL`. Returned rows: 1.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| N | TOTAL |
| --- | --- |
| 2 | 30 |

[Download SQL](/assets/dbms-9.0/dfq/tsv/11.sql)

## Errors and Resolutions

### Using an Unsupported Option

```sql
SELECT *
FROM READ('/srv/dfq/sensor.tsv',
 'format=tsv',
 'unknown_option=true');
```

Expected error: `INVALID_OPTION`. An unregistered option is not ignored but rejected with
INVALID_OPTION. Use the names in the option table.

[Download the error SQL](/assets/dbms-9.0/dfq/tsv/12.sql)

### A Format or Selection Predicate Error

```sql
SELECT *
FROM READ('/srv/dfq/sensor.tsv',
 'format=tsv',
 'header=true',
 'names=id,v,label,day');
```

Expected error: `INVALID_OPTION`. names is combined with header=false. When there is a header, either
use the original names or state how the header is to be read as data.

[Download the error SQL](/assets/dbms-9.0/dfq/tsv/13.sql)

## Detailed Rules for Types, Structure, and Representation

TSV is a tabular format that separates fields with tabs. `format=tsv` selects the `tsv@1` reader,
which internally shares the same parser, type conversion, and file provider as CSV. It is used in the
Standard Edition.

How the format is decided depends on whether `format` is specified.

- Stating `format=tsv` pins tab separation.
- When omitted, it is detected from the file contents. TSV is chosen once a consistent field
  structure is confirmed from unquoted tabs; the extension alone never forces it.

A single-column or ambiguous input with no tab evidence ends up with the same verdict as CSV
auto-detection and can raise a format error. State `format=tsv` in that case.

When a table or VIEW shares the file's name, a quoted FROM and DESC look for that relation first.

Type inference, the SQL type names, DECIMAL, date, timestamp, TIME, TEXT, and per-column date formats
are the same as in [CSV](../csv/).

The defaults of `quote` and `escape` are both the double quote. Tabs and newlines inside a quoted
field, doubled quotes, and telling a NULL marker from a genuinely empty value all follow the same
rules as CSV.

Under TSV, `delimiter` may be omitted or set to the tab. Both `delimiter=\t` and an actual tab are
accepted, while any other delimiter is an `OPTION_CONFLICT`. When the user states a delimiter in
automatic mode, that setting is kept.

The existing style of calling `format=csv` with the tab as the delimiter still works. With the same
effective settings, the data and the meaning of the returned SQL columns are the same.

The identifiers such as the reader, format, and mapping do remain CSV, however. When the logical
column structure is the same, the `SCHEMA_ID` can be the same.

`profile=tsv.standard@1` pins `header=true`, tab separation, UTF-8, and `auto_detect=false`.

Because `auto_detect=false`, every column without a declared type is read as a string. Add
`type.<column>` for the columns you need as numbers or dates. Re-specifying an option the profile has
already pinned follows the same conflict rules as any other READ.

### Several Files, Compression, and Errors

For inputs of the same TSV format, multiple files and globs, column name combining, gzip and zstd
compression, the UTF-8, CP949, Latin-1, and UTF-16 encodings, and sequential, automatic, and explicit
parallelism are supported. The BOM, the header, and the schema are checked per file.

Mixed formats are not combined. Mixing CSV and TSV in an automatic call is an `OPTION_CONFLICT`. For
different formats, call READ separately and combine with `UNION ALL`. The handling of a user delimiter
under an explicit CSV is unchanged.

`on_error` and rejects, `null_padding`, `strict_mode`, comment and skip, sampling, and the various
limits are the same as in CSV.

- A physical raw is used without a reader format option, and for a compressed file it returns the
  compressed source as it is.
- A logical raw, and nodes, schema, list, inspect, project, and re-querying, use the TSV reader.
- Using `mode=elements` on a scalar is an error, because it is not an array.

An ordinary user can read only within the DIRECTORY READ scope SYS permitted. The same privilege is
required to obtain a file description.

Privileges are checked against **the executing user**, not the VIEW owner. The file provider also
checks symlinks and the directory boundary.

A re-query SQL statement and token pin `format=tsv` along with the effective settings at that time.

So a token issued by an older automatic CSV query replays as CSV even when re-executed. That is
separate from a new automatic query judging the same source to be TSV. Reader tokens and contexts keep
the SYS policy and the source and mapping guards unchanged.


## Detailed Rules for Auto-Detection, Quoting, and NULL

An unspecified delimiter, header, and type are inferred by auto_detect. With auto_detect=false the
default delimiter is the comma for CSV and the tab for TSV. sample_size is a record count, defaulting
to 20,480, and -1 means the whole sample. An uncompressed input uses a finite sample from the start,
the middle, and the end.
A long value or a different type that was absent from the sample is not promoted automatically when
it appears during execution.

encoding=auto picks UTF-8 or UTF-16 when there is a BOM and otherwise parses strictly as UTF-8.
State CP949 and Latin-1 explicitly. A delimiter, a newline, and a doubled quote inside quoting are
part of the cell.
quote and escape each take an ASCII character or a backslash, and an empty value turns that handling
off.
Even strict_mode=false is not an option that recovers every kind of broken framing.

null_values defaults to an empty list and applies to unquoted markers. A quoted empty string is
distinguished from SQL NULL, and allow_quoted_nulls applies the markers inside quoted fields too.
force_not_null prevents an existing value from being converted by a marker, but does not apply to a
genuinely missing value filled by null_padding.

on_error=skip skips column-count and value-conversion errors in rows whose boundaries are certain. It
does not hide encoding errors, unclosed quoting, I/O, resources, or cancellation.
mode=inspect with view=rejects provides diagnostics such as ROW, START_LINE, COLUMN_NAME, CODE,
MESSAGE, and RAW_PREFIX_HEX.
That query re-reads the file rather than showing stored results of an earlier execution.

When a string sample exceeds 32 KiB of UTF-8, TEXT is chosen automatically. An explicit VARCHAR and
all_varchar keep the VARCHAR limit, while an explicit TEXT takes precedence over them. Separately
from the 64 MiB of a single TEXT cell, a CSV or TSV record must keep the decoded field bytes plus one
terminator byte per field at or below 64 MiB in total.
So not even a single field payload can use the full 64 MiB exactly.

## Related Documents

- [Checking structure and columns](../../inspect/)
- [Extracting structured values and raw text](../../extract/)
- [Privileges and operations](../../operations/)

## Empty Header Names

When the header has an unnamed field, its original position is kept and it is given `cN` by that
1-based position. The column names of `year,,unit,`, for instance, are `year,c2,unit,c4`. Names are
compared case-insensitively against the existing ones, and on a collision unique names are formed as
`c2_2`, `c2_3`, and so on. Use these names in SELECT and in `type.<column name>`.
Confirm it with the `/tmp/dfq-read-lab/sql/http.sql` created by
[the remote exercises](../../remote-read/).

## DFE · COPY

[COPY → TSV](/dbms/dfe/formats/tsv/) · [13.8 Converting files with DFQ and DFE](/dbms/dfe/conversion/)

## Read time columns

{{< dbms_since "v9.0.0" >}}

Read local appointments as `LOCAL_TIMESTAMP`. Use DATETIME for readings with an offset.

[File column types](../../read-options/#file90)

### Check precision with COPY and READ

Use an unused writable server path on Standard Edition. Specify the same file in both statements.

```sql
COPY (SELECT TRUE AS b, DATE '2024-02-29' AS d, TIME '09:30:00.123456789' AS t,
             TIMESTAMP WITHOUT TIME ZONE '2024-02-29 09:30:00.123456789' AS l)
TO FILE '/tmp/mb90_round.tsv' FORMAT TSV;
SELECT b, d, t, l FROM READ('source=/tmp/mb90_round.tsv', 'format=tsv',
    'header=true','type.b=BOOLEAN','type.d=DATE','type.t=TIME','type.l=LOCAL_TIMESTAMP');
```

| b | d | t | l |
|---|---|---|---|
| true | 2024-02-29 | 09:30:00.123456789 | 2024-02-29 09:30:00.123456789 |

[Storage types by format](../../../dfe/types/#file90)

## Load empty fields

Set `null_values=""` only when empty fields between tabs mean missing data.
Add `allow_quoted_nulls=true` for quoted empties.
[Empty values](../csv/#empty-load) · [Error policy](../../../reference/sql/syntax/validate/#policy)
