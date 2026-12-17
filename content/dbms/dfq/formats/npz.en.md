---
type: docs
title: '12.4.7 NPZ'
weight: 70
toc: true
aliases:
  - /dbms-9.0/dfq/formats/npz/
---

{{< dbms_since "v9.0.0" >}}

Selects and queries an NPY array inside a ZIP. arrays.npz holds two arrays, main and matrix, so a
data query specifies array.

To [read multiple files](../../multiple-files/#format-rules), list each URI using the same scheme. Globs apply only to plain paths.
Check that the selected arrays have compatible data types and dimensions across files.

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
SELECT TO_HEX(id), TO_HEX(v)
FROM READ(
    '/srv/dfq/binary/samples/sensor.npz', 'format=npz', 'type.id=BINARY',
    'type.v=VARBINARY'
);
```

Selected elements, fixed arrays and structured records follow `numpy_bytes` order, preserving dtype
width and byte order. Big-endian 32-bit integer 123 yields `0000007B`. Two little-endian 16-bit
integers `[1,256]` yield `01000001`. Object dtype is unsupported.

## Read numeric arrays written by COPY {#read-copy-array}

This query uses a separate input file. Create it with the linked COPY example first.
[Export and restore numeric arrays](../../../dfe/formats/npz/#array-export)

```sql
SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.npz', 'format=npz',
    'arrays_as_columns=true')
ORDER BY id;
```

READ restores the element type and upper bound recorded by Machbase.

## Quick Lookup by Task

| Purpose | Settings combined | Example |
|---|---|---|
| Numeric aggregates over a structured array | `format`, `array`, `parallel` | [Example 1](#example-1) |
| Naming output aliases and types | `format`, `array`, `names`, `type.key` | [Example 2](#example-2) |
| Projecting selected structured fields | `format`, `array`, `project.key`, `project.reading` | [Example 3](#example-3) |
| Checking the array structure and compression | `format`, `mode`, `view` | [Example 4](#example-4) |
| Querying one row as an envelope | `format`, `array`, `columns`, `target`, `row` | [Example 5](#example-5) |
| Querying a matrix array as columns | `format`, `array`, `parallel` | [Example 6](#example-6) |
| A strong-consistency query on the selected array | `format`, `array`, `source.consistency` | [Example 7](#example-7) |

## The File and the Query Target

```text
arrays.npz (ZIP)
 ├─ main.npy   → array=main   → structured id/v, 5 rows
 └─ matrix.npy → array=matrix → shape [5,2], C1/C2

 mode=inspect + view=arrays → the array names with their dtype, shape, and compression
 array selection            → a data query on the selected member
```

## All Format Options

| Option | Default | Allowed values and range | Role |
|---|---|---|---|
| `array` | Not specified | The string and type rules described below | The logical name of an NPZ member with the final .npy removed |
| `nan_as_null` | false | true, false | Convert all NaNs to SQL NULL before type conversion, including genuine NaNs. |
| `arrays_as_columns` | false | true, false | Join equal-length 1-D scalar arrays by index. Cannot be combined with `array=`. Numeric array columns written by COPY use the auxiliary data for restoration. |
| `names` | Not specified | A comma-separated list using CSV quoting | Names the output columns in source order |
| `type.*` | Not specified | VARCHAR,TEXT,SHORT,INTEGER,LONG,USHORT,UINTEGER,ULONG,FLOAT,DOUBLE,DECIMAL,NUMERIC,DATETIME,TIMESTAMP,JSON,BINARY,VARBINARY,BOOLEAN,DATE,TIME,LOCAL_TIMESTAMP | The SQL type per column. Put the column name in place of * |
| `filename` | false | true / false | Adds a column with the source file name |
| `union_by_name` | true | true / false | The column-combining policy across several inputs. Check the per-reader constraints below |
| `on_error` | error | error,skip | How to handle conversion errors in recoverable, complete rows. Not a way to ignore corruption wholesale |
| `max_uncompressed_bytes` | 1073741824 | 1~9223372036854775807 | The decompressed byte limit for a selected compressed chunk or member |
| `max_spool_bytes` | 4294967296 | 1~9223372036854775807 | The spool byte limit per execution |
| `parallel` | auto | auto / false (sequential execution) | The execution policy. Check the supported combinations below |
| `threads` | Not specified | 1~32 | The upper bound on workers. Some readers create no parallel workers |
| `sources` | Not specified | A comma-separated list using CSV quoting | An ordered file list. Positional; must not be mixed with source |

The common mode, columns, target, row, field, project, column, source, and raw settings apply
together with [the READ common options](../../read-options/). The value lists in the table above are
input formats; values restricted by the constraints below cannot be executed on that reader. In
particular, the registered value list of parallel does not imply actual parallel processing support.
For per-view detail, check inspect's options and capabilities as well.

## Precedence and Permitted Combinations

Use `array=` to select a single member from a multi-member file. The array name is the value with
only the
final .npy removed and is case-sensitive. The CRC of the selected member is verified, which does not
mean every unselected member's data was queried. ZIP corruption is not hidden by on_error=skip.

## Option Combination Examples

<a id="example-1"></a>

### 1. Numeric Aggregates over a Structured Array

Receives the id and v of the source structured dtype as SQL columns.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/arrays.npz', 'format=npz', 'array=main',
 'parallel=false') ;
```

Returned columns: `N`, `TOTAL`. Returned rows: 1.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| N | TOTAL |
| --- | --- |
| 5 | 150 |

[Download SQL](/assets/dbms-9.0/dfq/npz/01.sql)

<a id="example-2"></a>

### 2. Naming Output Aliases and Types

Names the aliases in source order and keeps the integer carriers.

```sql
SELECT key,reading
FROM READ('/srv/dfq/arrays.npz', 'format=npz', 'array=main',
 'names=key,reading',
 'type.key=LONG') ORDER BY key LIMIT 3;
```

Returned columns: `key`, `reading`. Returned rows: 3.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| key | reading |
| --- | --- |
| 1 | 10 |
| 2 | 20 |
| 3 | 30 |

[Download SQL](/assets/dbms-9.0/dfq/npz/02.sql)

<a id="example-3"></a>

### 3. Projecting Selected Structured Fields

Restricts the output fields for use in SQL.

```sql
SELECT key,reading
FROM READ('/srv/dfq/arrays.npz', 'format=npz', 'array=main',
 'project.key=id',
 'project.reading=v') ORDER BY key LIMIT 3;
```

Returned columns: `key`, `reading`. Returned rows: 3.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| key | reading |
| --- | --- |
| 1 | 10 |
| 2 | 20 |
| 3 | 30 |

[Download SQL](/assets/dbms-9.0/dfq/npz/03.sql)

<a id="example-4"></a>

### 4. Checking the Array Structure and Compression

The listing is header information and does not mean the whole payload has been validated.

```sql
SELECT *
FROM READ('/srv/dfq/arrays.npz', 'format=npz', 'mode=inspect',
 'view=arrays') ;
```

Returned columns: `SOURCE`, `ARRAY_NAME`, `DTYPE`, `SHAPE`, `FORTRAN_ORDER`, `COMPRESSION`, `STORED_BYTES`, `UNCOMPRESSED_BYTES`, `VALIDATION`. Returned rows: 2.

[Download SQL](/assets/dbms-9.0/dfq/npz/04.sql)

<a id="example-5"></a>

### 5. Querying One Row as an Envelope

Receives a structured record as a value with its structure preserved.

```sql
SELECT DATA
FROM READ('/srv/dfq/arrays.npz', 'format=npz', 'array=main',
 'columns=envelope',
 'target=rows',
 'row=0') ;
```

Returned columns: `DATA`. Returned rows: 1.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| DATA |
| --- |
| {"id":1,"v":10} |

[Download SQL](/assets/dbms-9.0/dfq/npz/05.sql)

<a id="example-6"></a>

### 6. Querying a Matrix Array as Columns

In a two-dimensional array the first axis gives the rows and the second the columns C1 and C2.

```sql
SELECT C1,C2
FROM READ('/srv/dfq/arrays.npz', 'format=npz', 'array=matrix',
 'parallel=false') ORDER BY C1 LIMIT 3;
```

Returned columns: `C1`, `C2`. Returned rows: 3.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| C1 | C2 |
| --- | --- |
| 0 | 1 |
| 2 | 3 |
| 4 | 5 |

[Download SQL](/assets/dbms-9.0/dfq/npz/06.sql)

<a id="example-7"></a>

### 7. A Strong-Consistency Query on the Selected Array

Use the strong policy for a query that must pin the source.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/arrays.npz', 'format=npz', 'array=main',
 'source.consistency=strong') ;
```

Returned columns: `N`, `TOTAL`. Returned rows: 1.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| N | TOTAL |
| --- | --- |
| 5 | 150 |

[Download SQL](/assets/dbms-9.0/dfq/npz/07.sql)

## Errors and Resolutions

### Using an Unsupported Option

```sql
SELECT *
FROM READ('/srv/dfq/arrays.npz',
 'format=npz',
 'array=main',
 'unknown_option=true');
```

Expected error: `INVALID_OPTION`. An unregistered option is not ignored but rejected with
INVALID_OPTION. Use the names in the option table.

[Download the error SQL](/assets/dbms-9.0/dfq/npz/08.sql)

### A Format or Selection Predicate Error

```sql
SELECT *
FROM READ('/srv/dfq/bad.npz',
 'format=npz');
```

Expected error: `CORRUPT_DATA`. A corrupted file is not a normal empty result. Check the source
format and the file contents.

[Download the error SQL](/assets/dbms-9.0/dfq/npz/09.sql)

## Detailed Rules for Types, Structure, and Representation

### Mapping the Selected Array to Rows and Columns

| Source array | One row of `READ()` | Columns |
|---|---|---|
| A 0-D scalar | A single value | `VALUE` |
| 1-D `(N,)` | A single scalar | `VALUE` |
| 2-D `(N,M)`, `M≥1` | The values of the second axis | `C1` … `CM` |
| 2-D `(N,0)` | The empty array `[]` | `VALUE` JSON |
| 3-D or higher `(N,...)` | The array of all the remaining axes | `VALUE` JSON |
| Structured 0-D and 1-D | A single record | The source field names |
| Structured 2-D or higher | The remaining-axis array of each field | A JSON column per field |
| A first axis of length 0 | 0 rows, with the dtype schema kept | The columns per the rules above |

### SQL Types per dtype

| NumPy dtype | Default SQL type | Value rules |
|---|---|---|
| `bool` | INTEGER | false=0, true=1 |
| `i1`, `i2` / `i4` / `i8` | SHORT / INTEGER / LONG | Signed integers |
| `u1`, `u2` / `u4` / `u8` | USHORT / UINTEGER / ULONG | Unsigned integers |
| `f4` / `f8` | FLOAT / DOUBLE | The raw IEEE value. native distinguishes NaN and ±Infinity |
| `S` | BINARY | Preserves the fixed-width raw bytes, zero padding included |
| `U` | VARCHAR or TEXT | Validates the UTF-32 and delivers UTF-8; only trailing NUL padding is removed |
| `datetime64` | DATETIME | A naive epoch time in UTC; NaT is SQL NULL |
| `timedelta64` | LONG | The raw tick with no unit conversion; NaT is SQL NULL |
| A nested record, subarray, or higher-dimensional slice | JSON | Delivers the original nested structure in logical C order |

The file path can also go directly in the first argument. The format is detected from the content, but
when the verdict is ambiguous, or the file name does not reveal the format, state `format=npy` or
`format=npz`.
The per-format standard profiles `profile=npy.standard@1` and `profile=npz.standard@1` pin only that
format; they do not pin the array's dtype, shape, or the NPZ member.

The same profile can read a 1-D integer array and a 2-D real array alike. When an NPZ holds several
arrays, select a single member with `array=` even under a profile.

`FROM 'file name'` and `DESC 'file name'` also attempt file recognition. When a real table or view of
the same name exists, that relation is resolved first. A user other than SYS needs READ privileges on
the server directory.

### The Rules That Turn an Array into Rows and Columns

The first axis gives the rows. The values are read in **logical C order** even when the source was
stored in Fortran order. The stored byte offsets are computed from the dtype, the shape, and the
storage order.

So even `(N,1)` is **an object row with a `C1` column**, not a scalar `VALUE`.
An empty structured dtype keeps the row count of the first axis and returns the `VALUE` JSON `{}`.
A record or subarray inside a structured field is preserved as JSON. Padding bytes are not columns but
are kept in a raw byte extraction.

### Selecting and Listing the Arrays inside an NPZ

When an NPZ holds a single array it is selected automatically. For multiple arrays, select one with `array=name` or combine compatible members with `arrays_as_columns=true`.
The name is case-sensitive and is the ZIP member name with **only the final `.npy` removed**.
So `main` and `main.npy` are different selections. The empty logical name of a member called `.npy`
can be stated as `'array='`.

The same content as the listing is also in the catalog's `reader.arrays` JSON array. The catalog's
`shape` is a JSON number array rather than a string, and its `validation` is `header_only`.

### NumPy dtypes and SQL Types

The types are decided from the dtype in the NPY header. Values are not sampled to guess numbers or
dates. The SQL types of the result columns can be checked in advance with
`mode=inspect,view=columns`.

The actual type name of the SQL byte carrier is **BINARY**, and it holds variable-length bytes.
`type.column=BINARY` and `type.column=VARBINARY` are the same declaration. In the logical `DATA` and
canonical JSON of `S`, the raw bytes are represented as a **base64 string** and the `encoding` in
`_META` is shown as `base64`. Do not confuse a native BINARY with a logical base64 string as display
forms of the same value.

Each integer SQL type in the engine has a reserved NULL value. Reading the minimum of `i8` or the
maximum of `u8` as that default SQL type, for instance, is an explicit error; state a wider type where
one exists, and DECIMAL can be used at the `i8` and `u8` boundaries. Widening in the same way — the
minimum of `i2` as `INTEGER`, the maximum of `u4` as `ULONG` — is possible too.

FLOAT and DOUBLE each have reserved SQL NULL bits as well. When the maximum finite value of `f4`
equals the reserved value of the default FLOAT it is an error, but stating `type.n=DOUBLE` lets it be
read as an exact DOUBLE value. There is no wider native real type for the DOUBLE reserved value of
`f8`, so use `numpy_bytes` when you need the raw bits.
Whether a NULL collision occurs is judged against **the SQL output type you chose**, not the source
dtype.

`S0` and `U0` are an empty byte string and an empty string respectively, distinct from SQL NULL. A NUL
character inside `U` that is not trailing padding, an invalid UTF-32 code point, and a value that
native cannot represent are not converted quietly; an error and a raw byte query path are provided
instead.
The existing `JSON_EXTRACT_STRING` function returns SQL NULL when it extracts an empty JSON string, so
check whether the source value is empty directly in the native column or the envelope's `DATA` JSON
value. The empty-string examples use `DATA` read from a file rather than an inline JSON literal.

### Renaming, Nested Fields, and Explicit Types

`names=` is a CSV-style list that names **all** the output columns in order.
The column count must match, and when a name contains a comma, wrap the value by the CSV quoting
rules.
Using `filename=true` appends a file name column at the end, so include that name in `names=` too.
The case and Unicode of the source names are kept. A source name that cannot serve as a SQL column, or
a clash with a SQL identifier, is reported as an error rather than renamed arbitrarily.
Use a safe alias through `names=` or `project.*=`.

The names in `type.*` are the final output column names. When using `project.x=pose.x`, state it on
the alias `x` rather than the source path, as in `type.x=INTEGER`. The raw dtype, subarray shape, byte
order, and unit remain in the metadata. `dateformat`, `timestampformat`, `encoding`, `header`,
`delimiter`, and `sample_size` do not apply to binary dtype parsing.

`datetime64` computes a UTC DATETIME from the raw tick and the unit. `Y` and `M` convert by calendar
years and months, and the other fixed units by integer arithmetic. It is an error when the value
cannot be represented exactly within the engine's time range or at nanosecond precision. Stating
`type.ts=LONG` lets you see the raw tick before conversion. `timedelta64` is an unconverted LONG
tick.

The logical `DATA` and canonical JSON of `datetime64` and `timedelta64` are **raw tick JSON integers**
rather than time strings. NaT appears as a logical JSON null and as a native SQL NULL. When the
selected scalar is NaT, `reason=NaT` is recorded in `_META.validity.fields`. The NaT positions of a
whole large array are not enumerated without bound in a metadata DOM.
This policy is shown as `numpy_source.nat_reporting=selected_scalar_only`, and the dtype, shape, unit,
and raw bits of the whole array are preserved separately.

### Large Values, References, and Raw Bytes

An ordinary native JSON cell is delivered only when its actual canonical size is **32,768 bytes or
less**. A smaller value is never rejected on the basis of some estimated row size.
The returned VARCHAR limit of `JSON_EXTRACT_STRING` and `JSON_EXTRACT` is 32,768 bytes as well. In the
fixed input below, for instance, the extracted string is 32,760 bytes and the whole object exactly
32,768 bytes, so both are returned. An extraction result beyond the limit is neither truncated nor
fatal to the server; a `Buffer size insufficient.` error is returned.
This is a **function result** limit, separate from whether the source native JSON cell is
permitted.

A large array is not turned into a whole JSON DOM first; access it through the re-query operations in
`_REFS`. A non-finite FLOAT or DOUBLE is the raw IEEE value in native SQL but cannot be expressed as a
JSON number. In that case the envelope's DATA is SQL NULL and `_META.selection.status` is `REFERENCE`,
and you check `raw_canonical=no`, `raw_numpy=yes`, and the runnable query arguments in `_REFS`.

`numpy_bytes` gathers the **raw NPY payload bytes** of the selected value in logical C order and
returns them. Each scalar's raw byte order is kept, and the `S` and `U` padding is kept as it is.
Under Fortran storage order, the scattered positions are located by each element's offset and
gathered.
In an NPZ this is the NPY payload bytes after the selected member has been decompressed, not the
compressed bytes inside the ZIP nor an offset in the source file. `_OFFSET` is likewise an offset
within the byte stream returned this way.

`raw.representation=canonical_json` returns the UTF-8 JSON bytes of a logical value in chunks. For a
large array of finite values it provides reassemblable JSON, but a selection containing NaN or
Infinity aborts with an explicit error before the first chunk. A `mode=raw` with no representation
specified reads the physical bytes of the file itself. Applied to an NPZ, that is the ZIP file's
bytes.

You can obtain `query_args` and `example_sql` from `locator.operations.raw_canonical` or `raw_numpy`
in `_REFS`. Re-querying the same value requires the original source, target, global row, absolute
field path, mapping, and source revision guard. When a strong snapshot was requested, the re-query SQL
verifies the same source set and the selected NPZ array, and raises an explicit error if the file or
the parsing has changed.
Automatic selection of the single array in an NPZ pins the actual selected name for the re-query. When
several NPZ files each auto-selected a different single array, the first file's name is not forced
onto every file; the per-file selection and the whole-set guard are preserved.
Even with a single NPZ file, replacing the source file after a strong-consistency request makes the
re-query raise `SOURCE_CHANGED`; a temporarily extracted member is never treated as if it were the new
source.

Running the first SQL's `replay_sql` as a new query re-queries the raw bytes the locator designated.
For settings too long to display directly, check `READ_TOKEN` rather than `READ_SQL`.

### Several Files, Error Rows, and the Execution Policy

The arguments you will mostly use are below. Pass each one as a separate `'name=value'` SQL string.

You can give several leading positional file arguments, or use a `sources=` list and a glob.
Files of the same format are read in request order. The default is `union_by_name=true`, and with
false it is an error when the column set differs per file. `filename=true` appends a source file name
column at the end. `source.consistency=strong` pins the snapshots of every file before the first
result. An ordinary source set allows up to 4096 files, and strong multi-file up to 256.
For a set where automatic format detection mixes NPY and NPZ, use separate `READ()` calls and
`UNION ALL`.

`on_error=error` is the default. `on_error=skip` skips a whole row only for **a native value
conversion failure in a complete row**. Header, dtype, ZIP structure, CRC, I/O, memory, and
cancellation errors are not hidden by skip. To see the errors that can be skipped, query
`mode=inspect,view=rejects` separately with the same options.

`parallel=auto` and `parallel=false` currently run sequentially. `parallel=true` raises an unsupported
error. `threads` is validated in the range 1 to 32 but is not reported as having actually used
workers.

### Structure Queries, Limits, and Support Scope

Use `data`, `list`, `schema`, `inspect`, `elements`, `nodes`, and `raw`.
`row=` picks a 0-based row of the original first axis and is specified together with `target=rows`.
`field=` is a path inside that parent logical value. To see the child array of a higher-dimensional
slice, for instance, use `mode=elements` with an explicit `row` and `field`. No JSON document target is
added for NPY and NPZ, and the `rows` of the selected array is the default target.

NPZ reads stored, deflate, and ZIP64 members. object and pickle (including nested), complex, float16
and float128, a meaningless standalone void dtype, an encrypted ZIP, duplicate logical members, a
multi-disk ZIP, and unsupported compression methods are reported as a read error or an unsupported
format error. External `.npy.gz`, `.npy.zst`, `.npz.gz`, and `.npz.zst` wrapping does not apply to
this format. Distinguish it from the deflate inside an NPZ.

## Related Documents

- [Checking structure and columns](../../inspect/)
- [Extracting structured values and raw text](../../extract/)
- [Privileges and operations](../../operations/)

## Returning a Numeric Array

Selects a one-dimensional numeric array field from a structured record in an NPZ member.
State the return type as, for example, `type.payload=DOUBLE[65536]`. For how a nested array or an
input beyond the declared bound is handled, see
[READ's numeric list conversion](../../read-options/#typed-numeric-array).

## DFE · COPY

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.npz',
              'format=npz', 'arrays_as_columns=true',
              'nan_as_null=true');
```

[COPY → NPZ](/dbms/dfe/formats/npz/) · [13.8 Converting files with DFQ and DFE](/dbms/dfe/conversion/)

## Read time columns

{{< dbms_since "v9.0.0" >}}

Use `type.t=TIME` for time of day and `type.l=LOCAL_TIMESTAMP` for local timestamps. Combine
`nan_as_null=true` with `type.b=BOOLEAN` for nullable flags.

[File column types](../../read-options/#file90)

### Check precision with COPY and READ

Use an unused writable server path on Standard Edition. Specify the same file in both statements.

```sql
COPY (SELECT TRUE AS b, DATE '2024-02-29' AS d, TIME '09:30:00.123456789' AS t,
             TIMESTAMP WITHOUT TIME ZONE '2024-02-29 09:30:00.123456789' AS l)
TO FILE '/tmp/mb90_round.npz' FORMAT NPZ;
SELECT b, d, t, l FROM READ('source=/tmp/mb90_round.npz', 'format=npz',
    'arrays_as_columns=true','nan_as_null=true','type.b=BOOLEAN','type.t=TIME','type.l=LOCAL_TIMESTAMP');
```

| b | d | t | l |
|---|---|---|---|
| true | 2024-02-29 | 09:30:00.123456789 | 2024-02-29 09:30:00.123456789 |

[Storage types by format](../../../dfe/types/#file90)
