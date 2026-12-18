---
type: dbms-v2
title: Read NPZ files
weight: 70
toc: true
original: /dbms/dfq/formats/npz/
description: Select one array from an archive or combine arrays of equal length as columns.
nextstep: files/export/formats/npz
---

{{< dbms_since "v9.0.0" >}}

`arrays.npz` contains both observation records and a matrix. Check the [array list](#example-4)
for the members, then set `array=` to the member name without its `.npy` extension. Array names
are case-sensitive.

| Purpose | Setting | Result |
|---|---|---|
| Aggregate records | [`array=main`](#example-1) | 5 rows with `id` and `v` |
| Query the matrix | [`array=matrix`](#example-6) | `C1` and `C2` in each row |
| Restore a column-oriented COPY file | [`arrays_as_columns=true`](#read-copy-array) | Combine values at the same position into a row |

You cannot combine `array=`, which selects a single array, with `arrays_as_columns=true`, which
combines arrays as columns.

## Prepare the exercise {#prepare-the-exercise}

Extract the [exercise files](/assets/dbms-v2/en/9.0/dfq/samples.zip) into an empty `/srv/dfq` directory
on the **DB server**. If you change the directory, replace `/srv/dfq` in the SQL as well. [Check the connection and permissions](/dbms-v2/files/read/getting-started/),
then run one statement at a time.

The arrays `main` and `matrix` in `arrays.npz` serve different purposes. The first query reads
only `main`. Select `matrix` in [example 6](#example-6). In the basic sensor sample, `id` runs
from 1 to 5 and `v` is 10 times the ID. The IDs sum to 15 and the measurements to 150. Before reading
arrays from different files together, check their types and dimensions.

<a id="example-1"></a>

### 1. Aggregate numbers in a structured array {#1-aggregate-numbers-in-a-structured-array}

Read id and v from the original structured dtype as SQL columns.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/arrays.npz', 'format=npz', 'array=main',
 'parallel=false') ;
```

| N | TOTAL |
| --- | --- |
| 5 | 150 |

1 row returned · [Download SQL](/assets/dbms-9.0/dfq/npz/01.sql)

## Find an example by task {#find-an-example-by-task}

| Purpose | Settings combined | Example |
|---|---|---|
| Numeric aggregates over a structured array | `format`, `array`, `parallel` | [Example 1](#example-1) |
| Naming output aliases and types | `format`, `array`, `names`, `type.key` | [Example 2](#example-2) |
| Select specific record fields | `format`, `array`, `project.key`, `project.reading` | [Example 3](#example-3) |
| Checking the array structure and compression | `format`, `mode`, `view` | [Example 4](#example-4) |
| Return one row as an envelope | `format`, `array`, `columns`, `target`, `row` | [Example 5](#example-5) |
| Querying a matrix array as columns | `format`, `array`, `parallel` | [Example 6](#example-6) |
| Read the selected array with strong consistency | `format`, `array`, `source.consistency` | [Example 7](#example-7) |

[All options](#all-format-options) · [Errors and fixes](#errors-and-fixes) · [Types and structure](#type-structure-and-representation-rules)
· [Extract bytes](#field-bytes) · [Restore arrays from COPY output](#read-copy-array)

Long results show only the first rows. The count refers to all rows returned.

## File and query target {#file-and-query-target}

```text
arrays.npz (ZIP)
 ├─ main.npy   → array=main   → structured id/v, 5 rows
 └─ matrix.npy → array=matrix → shape [5,2], C1/C2

 mode=inspect + view=arrays → names, dtype, shape, compression
 select array              → read the selected member
```

## Combine options {#combine-options}

<a id="example-2"></a>

### 2. Set output aliases and types {#2-set-output-aliases-and-types}

Assign aliases in the original order and read the ID as an integer.

```sql
SELECT key,reading
FROM READ('/srv/dfq/arrays.npz', 'format=npz', 'array=main',
 'names=key,reading',
 'type.key=LONG') ORDER BY key LIMIT 3;
```

| key | reading |
| --- | --- |
| 1 | 10 |
| 2 | 20 |
| 3 | 30 |

3 rows returned · [Download SQL](/assets/dbms-9.0/dfq/npz/02.sql)

<a id="example-3"></a>

### 3. Select individual record fields {#3-select-individual-record-fields}

Select only the output fields needed by the SQL query.

```sql
SELECT key,reading
FROM READ('/srv/dfq/arrays.npz', 'format=npz', 'array=main',
 'project.key=id',
 'project.reading=v') ORDER BY key LIMIT 3;
```

| key | reading |
| --- | --- |
| 1 | 10 |
| 2 | 20 |
| 3 | 30 |

3 rows returned · [Download SQL](/assets/dbms-9.0/dfq/npz/03.sql)

<a id="example-4"></a>

### 4. Check array structure and compression {#4-check-array-structure-and-compression}

The listing is header information and does not mean the whole payload has been validated.

```sql
SELECT *
FROM READ('/srv/dfq/arrays.npz', 'format=npz', 'mode=inspect',
 'view=arrays') ;
```

The result has 2 rows with columns `SOURCE`, `ARRAY_NAME`, `DTYPE`, `SHAPE`, `FORTRAN_ORDER`, `COMPRESSION`, `STORED_BYTES`, `UNCOMPRESSED_BYTES`
and `VALIDATION`.

2 rows returned · [Download SQL](/assets/dbms-9.0/dfq/npz/04.sql)

<a id="example-5"></a>

### 5. Read one row as an envelope {#5-read-one-row-as-an-envelope}

Retrieve a structured record as one value, preserving its structure.

```sql
SELECT DATA
FROM READ('/srv/dfq/arrays.npz', 'format=npz', 'array=main',
 'columns=envelope',
 'target=rows',
 'row=0') ;
```

| DATA |
| --- |
| {"id":1,"v":10} |

1 row returned · [Download SQL](/assets/dbms-9.0/dfq/npz/05.sql)

<a id="example-6"></a>

### 6. Read a matrix as columns {#6-read-a-matrix-as-columns}

In a 2D array the first axis supplies the rows. The second axis supplies columns C1 and C2 in this example.

```sql
SELECT C1,C2
FROM READ('/srv/dfq/arrays.npz', 'format=npz', 'array=matrix',
 'parallel=false') ORDER BY C1 LIMIT 3;
```

| C1 | C2 |
| --- | --- |
| 0 | 1 |
| 2 | 3 |
| 4 | 5 |

3 rows returned · [Download SQL](/assets/dbms-9.0/dfq/npz/06.sql)

<a id="example-7"></a>

### 7. Read the selected array with strong consistency {#7-read-the-selected-array-with-strong-consistency}

Use `source.consistency=strong` if a file might be replaced while you query it and you need a consistent
point-in-time view. Check that you have enough [temporary disk space](/dbms-v2/files/read/operations/#remote-read-spool)
for the full input.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/arrays.npz', 'format=npz', 'array=main',
 'source.consistency=strong') ;
```

| N | TOTAL |
| --- | --- |
| 5 | 150 |

1 row returned · [Download SQL](/assets/dbms-9.0/dfq/npz/07.sql)

## Return a numeric array {#return-a-numeric-array}

Select a one-dimensional numeric array field from a structured record in an NPZ member. Specify
the return type, for example `type.payload=DOUBLE[65536]`. For nested arrays and inputs that exceed
the declared limit, see [Convert numeric lists in READ](/dbms-v2/files/read/read-options/#typed-numeric-array).

## Read time columns {#read-time-columns}

{{< dbms_since "v9.0.0" >}}

Use `type.t=TIME` for time of day and `type.l=LOCAL_TIMESTAMP` for local timestamps. Combine
`nan_as_null=true` with `type.b=BOOLEAN` for nullable flags.

[File column types](/dbms-v2/files/read/read-options/#file90)

### Check precision with COPY and READ {#check-precision-with-copy-and-read}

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

[Storage types by format](/dbms-v2/files/export/types/#file90)

## Read field bytes as BINARY {#field-bytes}

Prepare the separate files from the [binary data exercise](/dbms-v2/files/read/#binary-lab)
and use `TO_HEX` to inspect the bytes.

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

In the [exercise on reading selected elements of a numeric array](/dbms-v2/files/export/types/#numpy-fields),
compare the lengths of the four arrays for which `A[1]` is NULL. Also check [what happens when two files have different columns](/dbms-v2/files/export/types/#numpy-union).

This example uses a different input from the basic sensor sample in `/srv/dfq`. Run the following
COPY example first to create an array file in `/srv/export`. [Export and restore numeric arrays](/dbms-v2/files/export/formats/npz/#array-export)

```sql
SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.npz', 'format=npz',
    'arrays_as_columns=true')
ORDER BY id;
```

READ restores the element type and upper bound recorded by Machbase.

## Errors and fixes {#errors-and-fixes}

### Unsupported option {#unsupported-option}

```sql
SELECT *
FROM READ('/srv/dfq/arrays.npz',
 'format=npz',
 'array=main',
 'unknown_option=true');
```

Expect `INVALID_OPTION`. Remove `unknown_option` and check spelling and case in the [options table](#all-format-options).

[Download SQL for the error example](/assets/dbms-9.0/dfq/npz/08.sql)

### Format or selection error {#format-or-selection-error}

```sql
SELECT *
FROM READ('/srv/dfq/bad.npz',
 'format=npz');
```

Expect a `CORRUPT_DATA` error. The `bad.npz` sample is intentionally corrupt. Download the original
again or switch to a valid sample and retry the query.

[Download SQL for the error example](/assets/dbms-9.0/dfq/npz/09.sql)

## All format options {#all-format-options}

| Option | Default | Allowed values and range | Role |
|---|---|---|---|
| `array` | Not specified | See the format rules | The logical name of an NPZ member with the final .npy removed |
| `nan_as_null` | false | true, false | Convert all NaNs to SQL NULL before type conversion, including genuine NaNs. |
| `arrays_as_columns` | false | true, false | Join equal-length one-dimensional scalar arrays by position. This cannot be combined with `array=`. Numeric array columns written by COPY use auxiliary information for restoration. |
| `names` | Not specified | A comma-separated list using CSV quoting | Names the output columns in source order |
| `type.*` | Not specified | VARCHAR,TEXT,SHORT,INTEGER,LONG,USHORT,UINTEGER,ULONG,FLOAT,DOUBLE,DECIMAL,NUMERIC,DATETIME,TIMESTAMP,JSON,BINARY,VARBINARY,BOOLEAN,DATE,TIME,LOCAL_TIMESTAMP | SQL type per column. Replace `*` with a column name. |
| `filename` | false | true / false | Add a column for the source filename |
| `union_by_name` | true | true / false | Column matching across inputs. See the format-specific restrictions. |
| `on_error` | error | error,skip | Handles recoverable conversion errors on complete rows. Other corruption still causes an error. |
| `max_uncompressed_bytes` | 1073741824 | 1~9223372036854775807 | The decompressed byte limit for a selected compressed chunk or member |
| `max_spool_bytes` | 4294967296 | 1~9223372036854775807 | Maximum spool bytes per execution |
| `parallel` | auto | auto / false (sequential execution) | See supported combinations below |
| `threads` | Not specified | 1~32 | Maximum workers. Some formats may run sequentially. |
| `sources` | Not specified | Comma-separated list. Use double quotes where needed. | Ordered file list. Do not combine with positional paths or `source`. |

See [common READ options](/dbms-v2/files/read/read-options/) for `mode`, `columns`, `target`, `row`, `field`, `project.*`, `column.*`, `source`,
and `raw`. Even when `parallel` is available, parallel execution depends on the format and input.
Check [`view=capabilities`](/dbms-v2/files/read/inspect/#inspect-by-task) for the operations supported
by this file.

## Precedence and allowed combinations {#precedence-and-allowed-combinations}

- Set `array=` to the member name with only the final `.npy` removed. Match the case exactly.
- The reader checks the CRC of the selected member. Query the other members individually to check them for corruption.
- `on_error=skip` cannot recover from corruption of the ZIP file itself.

To [read multiple files](/dbms-v2/files/read/multiple-files/#format-rules), list each URI using the same scheme. Globs apply only to plain paths.
Check that the selected arrays have compatible data types and dimensions across files.

## Type, structure and representation rules {#type-structure-and-representation-rules}

### Map the selected array to rows and columns {#map-the-selected-array-to-rows-and-columns}

| Source array | One row from `READ()` | Columns |
|---|---|---|
| 0D scalar | One value | `VALUE` |
| 1D `(N,)` | One scalar | `VALUE` |
| 2D `(N,M)`, `M≥1` | Values on the second axis | `C1` … `CM` |
| 2D `(N,0)` | Empty array `[]` | `VALUE` JSON |
| 3D or higher `(N,...)` | Array of all remaining axes | `VALUE` JSON |
| Structured 0D and 1D | One record | Original field names |
| Structured, 2D or higher | Array of the remaining axes for each field | A JSON column per field |
| First axis length 0 | 0 rows, dtype schema retained | Columns follow the rules above. |

### SQL types by dtype {#sql-types-by-dtype}

| NumPy dtype | Default SQL type | Value rules |
|---|---|---|
| `bool` | INTEGER | false=0, true=1 |
| `i1`, `i2` / `i4` / `i8` | SHORT / INTEGER / LONG | Signed integers |
| `u1`, `u2` / `u4` / `u8` | USHORT / UINTEGER / ULONG | Unsigned integers |
| `f4` / `f8` | FLOAT / DOUBLE | Original IEEE value. Native output distinguishes NaN and ±Infinity. |
| `S` | BINARY | Preserve fixed-width bytes including zero padding |
| `U` | VARCHAR or TEXT | Validate UTF-32 and return UTF-8. Strip only trailing NUL padding. |
| `datetime64` | DATETIME | Time without a zone, interpreted relative to the UTC epoch. NaT yields SQL NULL. |
| `timedelta64` | LONG | Original ticks without unit conversion. NaT yields SQL NULL. |
| Nested record, subarray or higher-dimensional slice | JSON | Original nested structure in logical C order |

You can supply the file path directly as the first argument. The reader detects the format from
the contents. If detection is ambiguous or the filename gives no clue, specify `format=npy` or `format=npz`.
The standard profiles `profile=npy.standard@1` and `profile=npz.standard@1` fix only the format.
They leave dtype, shape and NPZ member selection open.

You can use the same profile to read a 1D integer array and a 2D floating-point array in separate
queries. To read one of several arrays in an NPZ file, select a member with `array=` even when
using a profile.

`FROM 'file_name'` and `DESC 'file_name'` also try to identify files. An existing table or view
of the same name takes precedence. Users other than SYS need READ access to the server directory.

### How an array becomes rows and columns {#how-an-array-becomes-rows-and-columns}

The first axis supplies the rows. The reader uses **logical C order** even when the source uses
Fortran storage order. It calculates stored byte offsets from dtype, shape and storage order.

Thus `(N,1)` produces **object rows with a `C1` column** instead of a scalar `VALUE`. An empty
structured dtype retains the first axis’s row count and returns JSON `{}` in `VALUE`. Records and
subarrays in structured fields are preserved as JSON. Padding bytes do not become columns, but
remain available in raw byte extraction.

### List and select arrays in NPZ {#list-and-select-arrays-in-npz}

If an NPZ file holds one array, the reader selects it automatically. For two or more, choose one
with `array=name` or combine compatible arrays with `arrays_as_columns=true`. Names are case-sensitive
and strip **only the final `.npy`** from the ZIP member name. Thus `main` and `main.npy` select
different arrays. For a member named `.npy`, specify its empty logical name with `'array='`.

The catalog’s `reader.arrays` JSON array contains the same information as the listing. In the catalog, `shape`
is a JSON array of numbers rather than a string, and `validation` is `header_only`.

### NumPy dtype and SQL types {#numpy-dtype-and-sql-types}

The dtype in the NPY header determines the type. The reader does not infer numbers or dates by
sampling values. Use `mode=inspect,view=columns` to check the SQL types of the result columns before querying.

The SQL type **BINARY** accepts variable-length bytes. `type.column=BINARY` and `type.column=VARBINARY`
are equivalent declarations. For `S`, logical `DATA` and canonical JSON encode the original bytes
as a **base64 string**, and `_META` reports the encoding as `base64`. Distinguish the bytes in
native BINARY from the encoded string in logical output.

Each SQL integer type reserves a value for NULL. For example, reading the minimum `i8` or maximum `u8`
with the default SQL type raises an explicit error. Specify a wider type if available, or use DECIMAL
for the `i8` and `u8` boundaries. You can also widen the minimum `i2` to `INTEGER` and the maximum `u4`
to `ULONG`.

FLOAT and DOUBLE also reserve bit patterns for SQL NULL. If the largest finite `f4` value matches
the FLOAT reservation, the default conversion fails. Set `type.n=DOUBLE` to read the exact value
as DOUBLE. For a `f8` value that matches the DOUBLE reservation, no wider native floating-point
type is available. Use `numpy_bytes` to retrieve the original bits. The **selected SQL output type**
determines NULL collisions, independently of the source dtype.

`S0` is an empty byte sequence and `U0` an empty string. Both are distinct from SQL NULL. A NUL
inside `U` other than trailing padding, an invalid UTF-32 code point or a value that native output
cannot represent causes an error. You can retrieve the original bytes. The existing `JSON_EXTRACT_STRING`
function can return SQL NULL for an empty JSON string. To check whether the source was empty, inspect
the native column or the JSON value of `DATA` in the envelope directly. The empty string example
uses `DATA` read from a file instead of an inline JSON literal.

### Column names, nested fields and explicit types {#column-names-nested-fields-and-explicit-types}

`names=` lists the names of **all** output columns in order using CSV syntax. The count must match.
Quote names containing commas according to CSV rules. `filename=true` appends a filename column,
so include its name in `names=` too. The reader preserves source name case and Unicode. Unusable
SQL column names and conflicting SQL identifiers raise errors and are never silently renamed. Supply
safe aliases with `names=` or `project.*=`.

`type.*` takes the final output column name. For `project.x=pose.x`, use `type.x=INTEGER` to specify
the type of the alias `x`. The original dtype, subarray shape, byte order and units remain in metadata.
Options `dateformat`, `timestampformat`, `encoding`, `header`, `delimiter` and `sample_size` do
not apply to binary dtype interpretation.

`datetime64` uses the original tick count and unit to calculate a UTC DATETIME. `Y` and `M` use
calendar years and months. Other fixed units use integer arithmetic. Values that cannot be represented
exactly within the engine’s time range or nanosecond precision raise an error. Set `type.ts=LONG`
to inspect the original tick count before conversion. `timedelta64` returns the unconverted ticks as LONG.

For `datetime64` and `timedelta64`, logical `DATA` and canonical JSON represent the **original tick count as a JSON integer**.
NaT becomes a JSON null in logical output and SQL NULL in native output. If the selected scalar
is NaT, `_META.validity.fields` records `reason=NaT`. The metadata DOM does not build an unbounded
list of NaT positions for a large array. `numpy_source.nat_reporting=selected_scalar_only` identifies
this policy. The dtype, shape, units and original bits of the full array are preserved separately.

### Large values, references, and raw bytes {#large-values-references-and-raw-bytes}

A regular native JSON cell is returned only when its actual canonical size is **32,768 bytes or less**.
An estimated row size alone cannot disqualify a smaller value. The VARCHAR results of `JSON_EXTRACT_STRING`
and `JSON_EXTRACT` also have a 32,768-byte limit. With the fixed input below, the extracted string
is 32,760 bytes and the entire object is exactly 32,768 bytes, so both are returned. A result above
the limit raises `Buffer size insufficient.` without truncation or server shutdown. This limit
applies to the **function result** separately from the original native JSON cell.

Use the retrieval operations in `_REFS` to access large arrays without first building a full JSON
DOM. Nonfinite FLOAT and DOUBLE values keep their IEEE representations in native SQL but cannot
be JSON numbers. In that case, envelope DATA is SQL NULL and `_META.selection.status` is `REFERENCE`.
Check `_REFS` for `raw_canonical=no`, `raw_numpy=yes` and executable query arguments.

`numpy_bytes` gathers the **original NPY payload bytes** of the selected value in logical C order.
It preserves each scalar’s original byte order and the padding of `S` and `U`. For Fortran storage,
the reader locates the noncontiguous elements by offset and gathers them. In NPZ, the bytes come
from the NPY payload after decompressing the selected member. They do not represent compressed
ZIP bytes or a position in the original file. `_OFFSET` is an offset in the returned byte stream.

`raw.representation=canonical_json` returns the UTF-8 JSON bytes of a logical value in chunks.
You can reassemble the JSON for large arrays of finite values. A selection containing NaN or Infinity
fails explicitly before the first chunk. With no representation specified, `mode=raw` reads the
physical bytes of the file itself. For NPZ these are the ZIP bytes.

In `_REFS`, see `locator.operations.raw_canonical` or `raw_numpy` for `query_args` and `example_sql`.
Reading the same value again requires the original source, target, global row, absolute field path,
mapping and source revision guard. If you requested a strong snapshot, the retrieval SQL checks
the source set and selected NPZ array. It reports an explicit error if the file or interpretation
changed. When NPZ automatically selects a single array, the retrieval pins the actual name. If
several NPZ files each have a different sole array, retrieval preserves the selection for each
file and the guard for the entire set. The first file’s name is never imposed on the others. Even
for a single NPZ file, replacing the source after requesting strong consistency causes retrieval
to fail with `SOURCE_CHANGED`. A temporarily extracted member cannot stand in for the new source.

Run `replay_sql` from the first SQL statement as a new query to retrieve the original bytes specified
by the locator. When the settings are too long to display, look for `READ_TOKEN` in place of `READ_SQL`.

### Multiple inputs, rejected rows, and execution options {#multiple-inputs-rejected-rows-and-execution-options}

The following arguments are commonly used. Pass each one as a separate `'name=value'` SQL string.

You can start with several positional file arguments or use a `sources=` list and glob patterns.
Files of the same format are read in request order. The default is `union_by_name=true`. With false,
differing column sets among files raise an error. `filename=true` appends the source filename column. `source.consistency=strong`
pins a snapshot of every file before the first result. A regular source set supports up to 4096
files, a strong multi-file read up to 256. If automatic detection finds both NPY and NPZ, use separate `READ()`
calls and combine the results with `UNION ALL`.

The default is `on_error=error`. With `on_error=skip`, the reader can skip an entire row **only when conversion of a native value in a complete row fails**.
Header, dtype, ZIP structure, CRC, I/O, memory and cancellation errors still stop the read. To
inspect skippable errors, run a separate `mode=inspect,view=rejects` query with the same options.

`parallel=auto` and `parallel=false` currently run sequentially. `parallel=true` raises an unsupported
option error. `threads` is validated against the range 1–32, but the reader does not report that
any workers were actually used.

### Inspect structure and check support and limits {#inspect-structure-and-check-support-and-limits}

Available modes are `data`, `list`, `schema`, `inspect`, `elements`, `nodes` and `raw`. Use `row=`
with `target=rows` to select a zero-based row on the original first axis. `field=` gives the path
within the logical parent value. For example, to inspect a child array in a higher-dimensional
slice, use `mode=elements` and specify `row` and `field` explicitly. NPY and NPZ have no JSON document
target. The default target is `rows` of the selected array.

NPZ supports stored, deflate and ZIP64 members. Object/pickle values, including nested ones, complex
numbers, float16, float128, standalone void dtypes without a defined meaning, encrypted ZIP files,
duplicate logical members, multi-disk ZIP files and unsupported compression methods raise read
or unsupported format errors. External `.npy.gz`, `.npy.zst`, `.npz.gz` and `.npz.zst` wrappers
are unsupported. Internal deflate compression of NPZ members is supported.

<a id="dfe--copy"></a>

## Read the exported file back {#read-the-exported-file-back}

Run this after creating `/srv/export/out.npz` in the [export exercise](/dbms-v2/files/export/formats/npz/).
Expect 4 rows, 3 non-NULL values, a sum of 30 and an average of 10.

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.npz',
              'format=npz', 'arrays_as_columns=true',
              'nan_as_null=true');
```

[COPY → NPZ](/dbms-v2/files/export/formats/npz/) · [Convert files with DFQ and DFE](/dbms-v2/files/export/conversion/)

## Related pages {#related-pages}

- [Checking structure and columns](/dbms-v2/files/read/inspect/)
- [Extract structured values and original bytes](/dbms-v2/files/read/extract/)
- [Privileges and operations](/dbms-v2/files/read/operations/)
