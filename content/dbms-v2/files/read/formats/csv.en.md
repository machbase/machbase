---
type: dbms-v2
title: Read CSV files
weight: 10
toc: true
original: /dbms/dfq/formats/csv/
description: Set the header and column types, then trace a missing row back to its source file and line number.
nextstep: files/export/formats/csv
---

{{< dbms_since "v9.0.0" >}}

If each line represents a reading, first decide whether line one contains data. In `sensor.csv`, `id,v,label,day`
is the header. The first observation is `1,10,sensor-1,2026-11-01` on the next line.

| Symptom | First setting to check |
|---|---|
| First reading missing from a file without a header | [`header=false` and `names`](#example-2) |
| Equipment writes `1.234,50` | [Separate column and decimal delimiters](#example-9) |
| 5 input records but 4 rows returned | [Find rejected lines with `view=rejects`](/dbms-v2/files/read/troubleshooting/#csv-rejected-row) |
| An empty field and NULL look the same | [Preserve zero length or convert to missing](#empty-load) |

If you know the schema of a remote CSV, set `auto_detect=false` and specify the header, delimiter,
and column types. See [read the first three rows of a remote CSV](/dbms-v2/files/read/remote-read/ranges/#run)
for range request requirements.

## Prepare the exercise {#prepare-the-exercise}

Extract the [exercise files](/assets/dbms-v2/en/9.0/dfq/samples.zip) into an empty `/srv/dfq` directory
on the **DB server**. If you change the directory, replace `/srv/dfq` in the SQL as well. [Check the connection and permissions](/dbms-v2/files/read/getting-started/),
then run one statement at a time.

Check for the trailing `s` in the file name. `sensor.csv` has five valid inputs. The file `sensors.csv`
in [find missing rows](/dbms-v2/files/read/troubleshooting/#csv-rejected-row) includes errors.
In the basic sensor sample, `id` runs from 1 to 5 and `v` is 10 times the ID. The IDs sum to 15
and the readings to 150.

<a id="example-1"></a>

### 1. Set the header and numeric types {#1-set-the-header-and-numeric-types}

Specify the header explicitly and calculate the exact numeric sum.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/sensor.csv', 'format=csv', 'header=true',
 'type.id=LONG',
 'type.v=LONG') ;
```

| N | TOTAL |
| --- | --- |
| 5 | 150 |

1 row returned · [Download SQL](/assets/dbms-9.0/dfq/csv/01.sql)

## Find an example by task {#find-an-example-by-task}

| Purpose | Settings combined | Example |
|---|---|---|
| Pinning the header and numeric types | `format`, `header`, `type.id`, `type.v` | [Example 1](#example-1) |
| Naming columns and types without a header | `format`, `header`, `names`, `type.id`, `type.v` | [Example 2](#example-2) |
| Set a date format and sample the whole file | `format`, `type.day`, `dateformat.day`, `sample_size` | [Example 3](#example-3) |
| Select fields and set types for their aliases | `format`, `project.key`, `project.reading`, `type.id` | [Example 4](#example-4) |
| Adding the file and physical line to the original columns | `format`, `column.source_file`, `column.line_no` | [Example 5](#example-5) |
| Combine multiple files by column name | `format`, `sources`, `union_by_name`, `filename` | [Example 6](#example-6) |
| Querying gzip with fixed types | `format`, `compression`, `type.v`, `parallel` | [Example 7](#example-7) |
| Choose TEXT based on memory and the return type | `format`, `type.label`, `auto_detect`, `header` | [Example 8](#example-8) |
| Combining the decimal point, thousands separator, and explicit types | `format`, `delimiter`, `header`, `type.id`, `type.v`, `decimal_separator`, `thousands` | [Example 9](#example-9) |
| Combine NULL markers, quoted NULLs and missing fields | `format`, `header`, `type.id`, `type.v`, `type.label`, `null_values`, `allow_quoted_nulls`, `null_padding`, `force_not_null` | [Example 10](#example-10) |
| Combining comments, skipped leading lines, and types without a header | `format`, `skip`, `comment`, `header`, `names`, `all_varchar`, `type.v` | [Example 11](#example-11) |

[All options](#all-format-options) · [Errors and fixes](#errors-and-fixes) · [Types and structure](#type-structure-and-representation-rules)
· [Extract bytes](#field-bytes) · [Restore arrays from COPY output](#read-copy-array)

Long results show only the first rows. The count refers to all rows returned.

## Combine options {#combine-options}

When combining files from different dates, distinguish [matching input columns by name](#example-6)
from [BY NAME](/dbms-v2/sql/syntax/validate/#mapping) in a load statement.

<a id="example-2"></a>

### 2. Specify names and types without a header {#2-specify-names-and-types-without-a-header}

Preserve the first row of a headerless input as data.

```sql
SELECT id,v
FROM READ('/srv/dfq/no-header.csv', 'format=csv', 'header=false',
 'names=id,v,label,day',
 'type.id=LONG',
 'type.v=LONG') ORDER BY id LIMIT 3;
```

| id | v |
| --- | --- |
| 1 | 10 |
| 2 | 20 |
| 3 | 30 |

3 rows returned · [Download SQL](/assets/dbms-9.0/dfq/csv/02.sql)

<a id="example-3"></a>

### 3. Specify a date format and sample the whole file {#3-specify-a-date-format-and-sample-the-whole-file}

Convert date strings using the specified format.

```sql
SELECT id,day
FROM READ('/srv/dfq/sensor.csv', 'format=csv', 'type.day=DATE',
 'dateformat.day=%Y-%m-%d',
 'sample_size=-1') LIMIT 3;
```

| id | day |
| --- | --- |
| 1 | 2026-11-01 09:00:00 |
| 2 | 2026-11-01 09:00:00 |
| 3 | 2026-11-01 09:00:00 |

3 rows returned · [Download SQL](/assets/dbms-9.0/dfq/csv/03.sql)

<a id="example-4"></a>

### 4. Select fields and set types for their aliases {#4-select-fields-and-set-types-for-their-aliases}

CSV and TSV use the source input column names in type, while project sets the output aliases.

```sql
SELECT key,reading
FROM READ('/srv/dfq/sensor.csv', 'format=csv', 'project.key=id',
 'project.reading=v',
 'type.id=LONG') ORDER BY key LIMIT 3;
```

| key | reading |
| --- | --- |
| 1 | 10 |
| 2 | 20 |
| 3 | 30 |

3 rows returned · [Download SQL](/assets/dbms-9.0/dfq/csv/04.sql)

<a id="example-5"></a>

### 5. Add the file name and physical line to the original columns {#5-add-the-file-name-and-physical-line-to-the-original-columns}

The logical row and the physical line number can differ because of quoted newlines and the header.

```sql
SELECT id,source_file,line_no
FROM READ('/srv/dfq/sensor.csv', 'format=csv', 'column.source_file=meta.source',
 'column.line_no=meta.csv.start_line') LIMIT 3;
```

| id | source_file | line_no |
| --- | --- | --- |
| 1 | /srv/dfq/sensor.csv | 2 |
| 2 | /srv/dfq/sensor.csv | 3 |
| 3 | /srv/dfq/sensor.csv | 4 |

3 rows returned · [Download SQL](/assets/dbms-9.0/dfq/csv/05.sql)

<a id="example-6"></a>

### 6. Combine files by column name {#6-combine-files-by-column-name}

Do not use source and sources together.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('format=csv', 'sources=/srv/dfq/part-1.csv,/srv/dfq/part-2.csv',
 'union_by_name=true',
 'filename=true') ;
```

| N | TOTAL |
| --- | --- |
| 10 | 300 |

1 row returned · [Download SQL](/assets/dbms-9.0/dfq/csv/06.sql)

<a id="example-7"></a>

### 7. Read gzip files with fixed types {#7-read-gzip-files-with-fixed-types}

Specify compression handling and numeric types, then read sequentially.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/sensor.csv.gz', 'format=csv', 'compression=gzip',
 'type.v=LONG',
 'parallel=false') ;
```

| N | TOTAL |
| --- | --- |
| 5 | 150 |

1 row returned · [Download SQL](/assets/dbms-9.0/dfq/csv/07.sql)

<a id="example-8"></a>

### 8. Choose TEXT based on memory and the return type {#8-choose-text-based-on-memory-and-the-return-type}

Explicit TEXT takes precedence over automatic detection. LENGTH counts bytes.

```sql
SELECT id,LENGTH(label) AS BYTES
FROM READ('/srv/dfq/sensor.csv', 'format=csv', 'type.label=TEXT',
 'auto_detect=false',
 'header=true') LIMIT 3;
```

| id | BYTES |
| --- | --- |
| 1 | 8 |
| 2 | 8 |
| 3 | 8 |

3 rows returned · [Download SQL](/assets/dbms-9.0/dfq/csv/08.sql)

<a id="example-9"></a>

### 9. Combine decimal and thousands separators with explicit types {#9-combine-decimal-and-thousands-separators-with-explicit-types}

The first reading in `locale.csv` is `1;1.234,50`. Split the ID and value at the semicolon and
parse `1.234,50` as 1234.50. Thousands groups must have three digits. In `decimal_separator=,`,
do not put a space or a line break after the comma.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/locale.csv',
 'format=csv',
 'delimiter=;',
 'header=true',
 'type.id=LONG',
 'type.v=DOUBLE',
 'decimal_separator=,',
 'thousands=.');
```

| N | TOTAL |
| --- | --- |
| 2 | 3234.75 |

1 row returned · [Download SQL](/assets/dbms-v2/dfq/csv/09.sql)

<a id="example-10"></a>

### 10. Combine NULL markers, quoted NULLs and missing fields {#10-combine-null-markers-quoted-nulls-and-missing-fields}

The `NULL` on row one matches the marker. The quoted `"NULL"` on row two also matches because `allow_quoted_nulls=true`
is set. Row three lacks the final `label` field, so `null_padding=true` fills it in. All three
produce SQL NULL. Compare this with [reading empty strings](/dbms-v2/files/read/formats/csv/#empty-load)
in fields that are present but empty.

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

| id | label |
| --- | --- |
| 1 | NULL |
| 2 | NULL |
| 3 | NULL |

3 rows returned · [Download SQL](/assets/dbms-9.0/dfq/csv/10.sql)

<a id="example-11"></a>

### 11. Combine comments, skipped lines and types without a header {#11-combine-comments-skipped-lines-and-types-without-a-header}

Skip the first physical line and exclude comment lines. Read v as LONG and the remaining columns as strings.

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

| N | TOTAL |
| --- | --- |
| 2 | 30 |

1 row returned · [Download SQL](/assets/dbms-9.0/dfq/csv/11.sql)

## Read time columns {#read-time-columns}

{{< dbms_since "v9.0.0" >}}

Read local appointments as `LOCAL_TIMESTAMP`. Use DATETIME for readings with an offset.

[File column types](/dbms-v2/files/read/read-options/#file90)

### Check precision with COPY and READ {#check-precision-with-copy-and-read}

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

[Storage types by format](/dbms-v2/files/export/types/#file90)

Select only true rows from the file above. Cast BOOLEAN to INTEGER before summing flags.

```sql
SELECT b, d, t FROM READ('source=/tmp/mb90_round.csv','header=true',
    'type.b=BOOLEAN','type.d=DATE','type.t=TIME') WHERE b;
```

## Store empty fields {#empty-load}

{{< dbms_since "v9.0.0" >}}

[empty.csv](/assets/dbms-9.0/dfq/validation/empty.csv) · [empty.sql](/assets/dbms-9.0/dfq/validation/empty.sql)

Use an empty exercise schema. On line two, the field after the comma is empty. Line three contains
a quoted empty string. Both have length 0 and both return false for `IS NULL`.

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

### Preserve empty strings {#preserve-empty-strings}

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

In a newly created TRANSACTION table, there are 3 rows and `COUNT(LABEL)=3`. Their lengths are
0, 0, and 3. IDs 1 and 2 have length 0, and no row contains NULL.

### Treat blanks as missing values {#treat-blanks-as-missing-values}

Combine both options only if empty fields mean missing data. The result has 3 rows and `COUNT(LABEL)=1`.
IDs 1 and 2 contain NULL.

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

### When the target cannot store empty values {#when-the-target-cannot-store-empty-values}

Validating the same file against LOG rejects 2 rows with `EMPTY_UNSUPPORTED`. One passes, but 0
rows are stored because this operation only validates the input.

```sql
CREATE LOG TABLE ZZ_LOG (ID LONG, LABEL VARCHAR(16));
VALIDATE INSERT INTO ZZ_LOG
SELECT * FROM READ('/srv/dfq/empty.csv', 'format=csv', 'header=true');

SELECT SELECT_ROW, COLUMN_NAME, VALUE_KIND, REASON, HINT
FROM V$INSERT_ERRORS ORDER BY ERROR_NO;
```

[TRANSACTION](/dbms-v2/tables/transaction/table-structure-schema/#empty-values) · [VALIDATE COPY](/dbms-v2/ingestion/validate-load/)

## Read field bytes as BINARY {#field-bytes}

Prepare the separate files from the [binary data exercise](/dbms-v2/files/read/#binary-lab)
and use `TO_HEX` to inspect the bytes.

```sql
SELECT TO_HEX(id), TO_HEX(s)
FROM READ(
    '/srv/dfq/binary/samples/tokens.csv', 'format=csv', 'header=true',
    'type.id=BINARY', 'type.s=VARBINARY'
);
```

NULL options apply first. Bytes include quotes and escapes but exclude delimiters and line endings.
`001` yields `303031` and `"a""b"` yields `226122226222`.

UTF-8 reads the token directly. For CP949, Latin-1, and UTF-16, the decoded source text is re-encoded
in the same character set. UTF-16 retains the input byte order. If a character has several encodings,
the resulting bytes may differ from the original.

## Read numeric arrays written by COPY {#read-copy-array}

This example uses a different input from the basic sensor sample in `/srv/dfq`. Run the following
COPY example first to create an array file in `/srv/export`. [Export and restore numeric arrays](/dbms-v2/files/export/formats/csv/#array-export)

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

## Errors and fixes {#errors-and-fixes}

### Unsupported option {#unsupported-option}

```sql
SELECT *
FROM READ('/srv/dfq/sensor.csv',
 'format=csv',
 'unknown_option=true');
```

Expect `INVALID_OPTION`. Remove `unknown_option` and check spelling and case in the [options table](#all-format-options).

[Download SQL for the error example](/assets/dbms-9.0/dfq/csv/12.sql)

### Format or selection error {#format-or-selection-error}

```sql
SELECT *
FROM READ('/srv/dfq/sensor.csv',
 'format=csv',
 'header=true',
 'names=id,v,label,day');
```

Expect `INVALID_OPTION`. Use names with header=false. If a header is present, use the original
column names or explicitly read the header as data.

[Download SQL for the error example](/assets/dbms-9.0/dfq/csv/13.sql)

If the column count is wrong or a value fails to convert, check `view=rejects` in [trace rejected rows to source lines](/dbms-v2/files/read/troubleshooting/#csv-rejected-row).

## All format options {#all-format-options}

| Option | Default | Allowed values and range | Role |
|---|---|---|---|
| `parallel` | auto | auto,true,false | See supported combinations below |
| `threads` | Not specified | 1~32 | Maximum workers. Some formats may run sequentially. |
| `header` | true if auto-detection is off | true / false | Use the first logical record as a header. See [auto-detection rules](#automatic-detection-quoting-and-null-rules). |
| `names` | Not specified | A comma-separated list using CSV quoting | Names the output columns in source order |
| `delimiter` | Comma | See the format rules | One delimiter character. TSV always uses a tab. |
| `encoding` | auto | auto,utf-8,cp949,latin-1,utf-16 | Decodes the input characters strictly |
| `null_values` | Empty list | A comma-separated list using CSV quoting | List of unquoted NULL markers that must match exactly |
| `type.*` | Not specified | string,int64,uint64,float64,bool,int16,int32,uint16,uint32,float32,VARCHAR,LONG,BIGINT,ULONG,UBIGINT,SHORT,SMALLINT,INTEGER,INT,USHORT,USMALLINT,UINTEGER,FLOAT,REAL,DOUBLE,BOOLEAN,DECIMAL,NUMERIC,date,datetime,TIMESTAMP,TIME,TEXT | SQL type per column. Replace `*` with a column name. |
| `auto_detect` | true | true / false | Infers the header, delimiter, and types |
| `all_varchar` | false | true / false | Use VARCHAR in place of inferred types. An explicit type takes precedence. |
| `sample_size` | 20480 | See the format rules | A positive record count, or -1 for all |
| `quote` | Double quote | See the format rules | The quoting character. An empty value disables quoting |
| `escape` | Double quote | See the format rules | The escape character. An empty value disables escaping |
| `dateformat` | Not specified | See the format rules | The common date parsing format |
| `dateformat.*` | Not specified | See the format rules | A per-column date format, taking precedence over the common one |
| `timestampformat.*` | Not specified | See the format rules | A per-column timestamp format |
| `timestampformat` | Not specified | See the format rules | The common timestamp parsing format |
| `timezone` | UTC | See the format rules | UTC or a numeric offset. Named time zones are not accepted. |
| `auto_type_candidates` | Not specified | A comma-separated list using CSV quoting | The candidate set for type inference. The string fallback is separate |
| `on_error` | error | error,skip | Handles recoverable conversion errors on complete rows. Other corruption still causes an error. |
| `null_padding` | false | true / false | Fills missing trailing fields with SQL NULL |
| `allow_quoted_nulls` | false | true / false | Applies NULL markers inside quoted fields too |
| `force_not_null` | Not specified | A comma-separated list using CSV quoting | Columns whose values are retained even if they match a NULL marker |
| `decimal_separator` | . | See the format rules | The numeric decimal point character |
| `thousands` | Not specified | See the format rules | The numeric thousands separator character |
| `comment` | Not specified | See the format rules | The comment start character on an unquoted physical line |
| `skip` | 0 | 0~9223372036854775807 | The number of physical lines to skip before header detection |
| `strict_mode` | true | true / false | Strict handling of malformed quoting |
| `compression` | auto | auto,none,gzip,zstd | The compression format of the external file |
| `sources` | Not specified | Comma-separated list. Use double quotes where needed. | Ordered file list. Do not combine with positional paths or `source`. |
| `union_by_name` | false | true / false | Column matching across inputs. See the format-specific restrictions. |
| `filename` | false | true / false | Add a column for the source filename |

See [common READ options](/dbms-v2/files/read/read-options/) for `mode`, `columns`, `target`, `row`, `field`, `project.*`, `column.*`, `source`,
and `raw`. Even when `parallel` is available, parallel execution depends on the format and input.
Check [`view=capabilities`](/dbms-v2/files/read/inspect/#inspect-by-task) for the operations supported
by this file.

## Precedence and allowed combinations {#precedence-and-allowed-combinations}

- For files without a header, set `header=false` and supply `names`.
- In `type.*`, replace `*` with the original input column name. Explicit types take precedence over `all_varchar` and type inference.
- With `auto_detect=true`, the reader infers any unspecified header, delimiter, or type. With detection disabled, `header` defaults to true.
- A date format specified for an individual column overrides the shared format. Types do not widen automatically during execution.

To [read multiple files](/dbms-v2/files/read/multiple-files/#format-rules), list each URI using the same scheme. Globs apply only to plain paths.
To align columns by header name, set both `header=true` and `union_by_name=true`.

## Type, structure and representation rules {#type-structure-and-representation-rules}

Pass each option as `'name=value'`. The `config=JSON` configuration object is unsupported. Results
for `DATA`, `_META`, `_REFS`, `DETAILS`, and `config_schema` can contain JSON.

- `columns` chooses the output layout for `mode=data`. `list` and `schema` describe the structure of the format.
- For `elements`, `nodes`, and `raw`, omit `columns`.
- `row` is the original parent’s position in the selected `target`. `field` is the path within the original value. You cannot specify `field` for `native` data.
- To read the bytes of the file itself, omit `row`, `field`, `format`, `profile`, CSV options, `time`, `axis`, and `canonical_json`.

By default, wrap quoted fields in double quotes and double any double quotes inside them. `trim`
for removing whitespace and `skip_rows` for skipping rows are not registered options. Use `skip`
for physical lines and `comment` for comments.

| Inferred input | SQL result |
|---|---|
| string | VARCHAR or TEXT depending on size |
| int64 / uint64 | LONG / ULONG |
| float64 | DOUBLE |
| bool | INTEGER 0 or 1 |

The minimum LONG (`INT64_MIN`) and maximum ULONG (`UINT64_MAX`) are reserved for SQL NULL in those
types. Regular queries or field projections may return `NATIVE_VALUE_UNREPRESENTABLE`. Check the
decimal string representation in `envelope` and the [result size and resource limits](/dbms-v2/files/read/operations/).

## Automatic detection, quoting and NULL rules {#automatic-detection-quoting-and-null-rules}

The auto_detect option infers any delimiter, header or type you omit. With auto_detect=false, CSV
defaults to a comma and TSV to a tab. The sample_size option counts records. It defaults to 20,480,
and -1 examines all records. For uncompressed input, a limited sample draws from the beginning,
middle and end. A longer value or a different type found later does not trigger automatic type
promotion at execution time.

With encoding=auto, a BOM selects UTF-8 or UTF-16. Without a BOM, decoding uses strict UTF-8. Specify
CP949 and Latin-1 explicitly. Delimiters, newlines and doubled quotes inside quoted fields belong
to the cell. Specify an ASCII character or backslash for quote and escape. An empty setting disables
the corresponding behavior. Even strict_mode=false cannot recover every damaged record boundary.

The null_values list is empty by default and applies to unquoted markers. A quoted empty string
is distinct from SQL NULL. Set allow_quoted_nulls to apply markers in quoted fields too. The force_not_null
option keeps present values from being converted to NULL by a marker. It does not affect missing
fields filled by null_padding.

Use on_error=skip to skip rows with a column count or conversion error when their boundaries are
known. Encoding errors, unclosed quotes, I/O, resource errors and cancellation still interrupt
reading. Using mode=inspect with view=rejects returns details including ROW, START_LINE, COLUMN_NAME,
CODE, MESSAGE and RAW_PREFIX_HEX. This diagnostic rereads the source file. It does not retrieve
the stored outcome of a previous run.

A sampled string longer than 32 KiB in UTF-8 automatically selects TEXT. An explicit VARCHAR or
all_varchar keeps the VARCHAR limit, and explicit TEXT takes precedence. Each TEXT cell is limited
to 64 MiB. Separately, an entire CSV or TSV record must fit within 64 MiB, counting all decoded
fields plus a 1-byte terminator per field. Even a single payload cannot use the entire 64 MiB.

## Empty header names {#empty-header-names}

An unnamed header field keeps its position and receives `cN` with N counted from 1. For example, `year,,unit,`
produces `year,c2,unit,c4`. If this conflicts with an existing name ignoring case, the reader tries `c2_2`, `c2_3`,
and so on until it finds a unique name. Use that name in SELECT and `type.<column_name>`. Check
the `/tmp/dfq-read-lab/sql/http.sql` script generated by the [remote exercise](/dbms-v2/files/read/remote-read/).

<a id="dfe--copy"></a>

## Read the exported file back {#read-the-exported-file-back}

[COPY → CSV](/dbms-v2/files/export/formats/csv/) · [Convert files with DFQ and DFE](/dbms-v2/files/export/conversion/)

## Related pages {#related-pages}

- [Checking structure and columns](/dbms-v2/files/read/inspect/)
- [Extract structured values and original bytes](/dbms-v2/files/read/extract/)
- [Privileges and operations](/dbms-v2/files/read/operations/)
