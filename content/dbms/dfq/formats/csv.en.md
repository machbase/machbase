---
type: docs
title: '12.4.1 CSV'
weight: 10
toc: true
aliases:
  - /dbms-9.0/dfq/formats/csv/
---

{{< dbms_since "v9.0.0" >}}

Reads rows by combining a delimiter, header, encoding, and column types. The sample has 4 columns —
id, v, label, day — and 5 rows.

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
    '/srv/dfq/binary/samples/tokens.csv', 'format=csv', 'header=true',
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
[Export and restore numeric arrays](../../../dfe/formats/csv/#array-export)

```sql
SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.csv', 'format=csv',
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
| Combining the decimal point, thousands separator, and explicit types | `format`, `delimiter`, `header`, `type.id`, `type.v`, `decimal_separator`, `thousands` | [Example 9](#example-9) |
| Combining NULL markers, quoted NULLs, and missing fields | `format`, `header`, `type.id`, `type.v`, `type.label`, `null_values`, `allow_quoted_nulls`, `null_padding`, `force_not_null` | [Example 10](#example-10) |
| Combining comments, skipped leading lines, and types without a header | `format`, `skip`, `comment`, `header`, `names`, `all_varchar`, `type.v` | [Example 11](#example-11) |

## All Format Options

| Option | Default | Allowed values and range | Role |
|---|---|---|---|
| `parallel` | auto | auto,true,false | The execution policy. Check the supported combinations below |
| `threads` | Not specified | 1~32 | The upper bound on workers. Some readers create no parallel workers |
| `header` | true | true / false | Uses the first logical record as the header |
| `names` | Not specified | A comma-separated list using CSV quoting | Names the output columns in source order |
| `delimiter` | Comma | The string and type rules described below | A single delimiter character. TSV is fixed to the tab |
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

names is combined with `header=false`. `type.*` is specified on the source input column names. Auto
detection infers an unspecified header, delimiter, and type, and the table's header default of true
applies when auto detection is off. An explicit type takes precedence over all_varchar and automatic
inference. A type is never widened quietly during execution. For dates, a per-column format takes
precedence over the global one.

## Option Combination Examples

<a id="example-1"></a>

### 1. Pinning the Header and Numeric Types

States the header explicitly and computes the numeric sum exactly.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/sensor.csv', 'format=csv', 'header=true',
 'type.id=LONG',
 'type.v=LONG') ;
```

Returned columns: `N`, `TOTAL`. Returned rows: 1.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| N | TOTAL |
| --- | --- |
| 5 | 150 |

[Download SQL](/assets/dbms-9.0/dfq/csv/01.sql)

<a id="example-2"></a>

### 2. Naming Columns and Types without a Header

Preserves the first row of a headerless input as data.

```sql
SELECT id,v
FROM READ('/srv/dfq/no-header.csv', 'format=csv', 'header=false',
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

[Download SQL](/assets/dbms-9.0/dfq/csv/02.sql)

<a id="example-3"></a>

### 3. Specifying a Date Format and the Whole Sample

Converts the date with a stated format instead of leaving it a string.

```sql
SELECT id,day
FROM READ('/srv/dfq/sensor.csv', 'format=csv', 'type.day=DATE',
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

[Download SQL](/assets/dbms-9.0/dfq/csv/03.sql)

<a id="example-4"></a>

### 4. Selecting Fields and Typing Aliases

CSV and TSV use the source input column names in type, while project sets the output aliases.

```sql
SELECT key,reading
FROM READ('/srv/dfq/sensor.csv', 'format=csv', 'project.key=id',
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

[Download SQL](/assets/dbms-9.0/dfq/csv/04.sql)

<a id="example-5"></a>

### 5. Adding the File and Physical Line to the Original Columns

The logical row and the physical line number can differ because of quoted newlines and the header.

```sql
SELECT id,source_file,line_no
FROM READ('/srv/dfq/sensor.csv', 'format=csv', 'column.source_file=meta.source',
 'column.line_no=meta.csv.start_line') LIMIT 3;
```

Returned columns: `id`, `source_file`, `line_no`. Returned rows: 3.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| id | source_file | line_no |
| --- | --- | --- |
| 1 | /srv/dfq/sensor.csv | 2 |
| 2 | /srv/dfq/sensor.csv | 3 |
| 3 | /srv/dfq/sensor.csv | 4 |

[Download SQL](/assets/dbms-9.0/dfq/csv/05.sql)

<a id="example-6"></a>

### 6. Combining Several Files by Name

Do not use source and sources together.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('format=csv', 'sources=/srv/dfq/part-1.csv,/srv/dfq/part-2.csv',
 'union_by_name=true',
 'filename=true') ;
```

Returned columns: `N`, `TOTAL`. Returned rows: 1.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| N | TOTAL |
| --- | --- |
| 10 | 300 |

[Download SQL](/assets/dbms-9.0/dfq/csv/06.sql)

<a id="example-7"></a>

### 7. Querying gzip with Fixed Types

States how to parse the compressed input and the numeric types, and runs sequentially.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/sensor.csv.gz', 'format=csv', 'compression=gzip',
 'type.v=LONG',
 'parallel=false') ;
```

Returned columns: `N`, `TOTAL`. Returned rows: 1.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| N | TOTAL |
| --- | --- |
| 5 | 150 |

[Download SQL](/assets/dbms-9.0/dfq/csv/07.sql)

<a id="example-8"></a>

### 8. Specifying TEXT with Memory and the Return Type in Mind

An explicit TEXT takes precedence over auto-detection. LENGTH is a byte length.

```sql
SELECT id,LENGTH(label) AS BYTES
FROM READ('/srv/dfq/sensor.csv', 'format=csv', 'type.label=TEXT',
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

[Download SQL](/assets/dbms-9.0/dfq/csv/08.sql)

<a id="example-9"></a>

### 9. Combining the Decimal Point, Thousands Separator, and Explicit Types

Specifies the delimiter and the numeric decimal point and thousands separator characters separately.
The thousands separator follows a strict three-digit grouping rule.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/locale.csv',
 'format=csv',
 'delimiter=;',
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

[Download SQL](/assets/dbms-9.0/dfq/csv/09.sql)

<a id="example-10"></a>

### 10. Combining NULL Markers, Quoted NULLs, and Missing Fields

Reads both unquoted and quoted NULLs as markers, and fills the missing label of a short last row with
SQL NULL as well. It is distinguished from a genuinely empty string.

```sql
SELECT id,label
FROM READ('/srv/dfq/nulls.csv',
 'format=csv',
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

[Download SQL](/assets/dbms-9.0/dfq/csv/10.sql)

<a id="example-11"></a>

### 11. Combining Comments, Skipped Leading Lines, and Types without a Header

Skips the first physical line and excludes comment lines. The rest is read as strings, with only v
pinned to an explicit LONG.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/comments.csv',
 'format=csv',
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

[Download SQL](/assets/dbms-9.0/dfq/csv/11.sql)

## Errors and Resolutions

### Using an Unsupported Option

```sql
SELECT *
FROM READ('/srv/dfq/sensor.csv',
 'format=csv',
 'unknown_option=true');
```

Expected error: `INVALID_OPTION`. An unregistered option is not ignored but rejected with
INVALID_OPTION. Use the names in the option table.

[Download the error SQL](/assets/dbms-9.0/dfq/csv/12.sql)

### A Format or Selection Predicate Error

```sql
SELECT *
FROM READ('/srv/dfq/sensor.csv',
 'format=csv',
 'header=true',
 'names=id,v,label,day');
```

Expected error: `INVALID_OPTION`. names is combined with header=false. When there is a header, either
use the original names or state how the header is to be read as data.

[Download the error SQL](/assets/dbms-9.0/dfq/csv/13.sql)

## Detailed Rules for Types, Structure, and Representation

Every argument is a `'name=value'` SQL string literal. **A config=JSON input is not allowed.** The
detailed rules live with the flat options. The JSON output of DATA, _META, _REFS, DETAILS, and
config_schema is unchanged.

columns is the result form of data, while list and schema describe that form. Stating columns is
forbidden with elements, nodes, and raw. row is the original parent ordinal of an explicit target.
field is a path based on the original logical value and is forbidden with native data. Do not attach
row, field, format, profile, the CSV settings, time, axis, or canonical_json to a physical raw.

By default, quoting uses double quotes and an internal escape is two double quotes. The option table
and the detailed rules below define quote/escape, comment, skip, and auto_detect behavior.
The trim and skip_rows options are not registered. An empty string is distinguished from
NULL and an unrepresentable value is never changed quietly. The ordinary returns are string→VARCHAR,
int64→LONG, uint64→ULONG, float64→DOUBLE, and bool→INTEGER 0 and 1. INT64_MIN of LONG and UINT64_MAX
of ULONG are reserved SQL NULL values, so a native or project query raises
NATIVE_VALUE_UNREPRESENTABLE while an envelope preserves them as exact decimal strings. The concrete
limits live with the limits and paths.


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

[COPY → CSV](/dbms/dfe/formats/csv/) · [13.8 Converting files with DFQ and DFE](/dbms/dfe/conversion/)

## Read time columns

{{< dbms_since "v9.0.0" >}}

Read local appointments as `LOCAL_TIMESTAMP`. Use DATETIME for readings with an offset.

[File column types](../../read-options/#file90)

### Check precision with COPY and READ

Use an unused writable server path on Standard Edition. Specify the same file in both statements.

```sql
COPY (SELECT TRUE AS b, DATE '2024-02-29' AS d, TIME '09:30:00.123456789' AS t,
             TIMESTAMP WITHOUT TIME ZONE '2024-02-29 09:30:00.123456789' AS l)
TO FILE '/tmp/mb90_round.csv' FORMAT CSV;
SELECT b, d, t, l FROM READ('source=/tmp/mb90_round.csv', 'format=csv',
    'header=true','type.b=BOOLEAN','type.d=DATE','type.t=TIME','type.l=LOCAL_TIMESTAMP');
```

| b | d | t | l |
|---|---|---|---|
| true | 2024-02-29 | 09:30:00.123456789 | 2024-02-29 09:30:00.123456789 |

[Storage types by format](../../../dfe/types/#file90)

Select only true rows from the file above. Cast BOOLEAN to INTEGER before summing flags.

```sql
SELECT b, d, t FROM READ('source=/tmp/mb90_round.csv','header=true',
    'type.b=BOOLEAN','type.d=DATE','type.t=TIME') WHERE b;
```

## Store empty fields {#empty-load}

{{< dbms_since "v9.0.0" >}}

[empty.csv](/assets/dbms-9.0/dfq/validation/empty.csv) · [empty.sql](/assets/dbms-9.0/dfq/validation/empty.sql)

Run in an empty practice schema.
Line 2 ends in a comma.
Line 3 contains a quoted empty field.
Both values have length zero and `IS NULL` returns false.

```csv
id,label
1,
2,""
3,abc
```

```sql
SELECT id, label, LENGTH(label), label IS NULL
FROM READ('/srv/dfq/empty.csv', 'format=csv', 'header=true')
ORDER BY id;
```

### Preserve empty strings

```sql
CREATE TRANSACTION TABLE ZZ_BIM_CSV (
    ID LONG PRIMARY KEY,
    LABEL VARCHAR(16)
);

INSERT INTO ZZ_BIM_CSV
SELECT * FROM READ('/srv/dfq/empty.csv', 'format=csv', 'header=true');

SELECT COUNT(*), COUNT(LABEL) FROM ZZ_BIM_CSV;
SELECT ID, LENGTH(LABEL), LABEL IS NULL FROM ZZ_BIM_CSV ORDER BY ID;
```

```sql
SELECT ID FROM ZZ_BIM_CSV WHERE LENGTH(LABEL) = 0 ORDER BY ID;
SELECT ID FROM ZZ_BIM_CSV WHERE LABEL IS NULL ORDER BY ID;
```

The new TRANSACTION table contains three rows.
`COUNT(LABEL)=3` and the lengths are 0, 0 and 3.
IDs 1 and 2 have empty labels.
None are NULL.

### Treat blanks as missing values

Use both options only when blanks mean missing data.
The result has three rows and `COUNT(LABEL)=1`.
IDs 1 and 2 have NULL labels.

```sql
CREATE TRANSACTION TABLE ZZ_MISSING (
    ID LONG PRIMARY KEY,
    LABEL VARCHAR(16)
);

INSERT INTO ZZ_MISSING
SELECT * FROM READ('/srv/dfq/empty.csv', 'format=csv', 'header=true',
                   'null_values=""', 'allow_quoted_nulls=true');

SELECT COUNT(*), COUNT(LABEL) FROM ZZ_MISSING;
SELECT ID FROM ZZ_MISSING WHERE LABEL IS NULL ORDER BY ID;
```

To convert only one column, use an expression in SELECT.

```sql
SELECT id, CASE WHEN LENGTH(label) = 0 THEN NULL ELSE label END AS label
FROM READ('/srv/dfq/empty.csv', 'format=csv', 'header=true')
ORDER BY id;
```

### When the target cannot store empty values

For LOG, two rows fail with `EMPTY_UNSUPPORTED`. One passes, but validation stores zero rows.

```sql
CREATE LOG TABLE ZZ_LOG (ID LONG, LABEL VARCHAR(16));
VALIDATE INSERT INTO ZZ_LOG
SELECT * FROM READ('/srv/dfq/empty.csv', 'format=csv', 'header=true');

SELECT SELECT_ROW, COLUMN_NAME, VALUE_KIND, REASON, HINT
FROM V$INSERT_ERRORS ORDER BY ERROR_NO;
```

[TRANSACTION](../../../rdb-table-usage/table-structure-schema/#empty-values) · [VALIDATE COPY](../../validate-load/)
