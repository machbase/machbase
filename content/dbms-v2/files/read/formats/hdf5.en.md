---
type: dbms-v2
title: Read HDF5 files
weight: 90
toc: true
original: /dbms/dfq/formats/hdf5/
description: Choose a single dataset or combine datasets in the same group as columns.
nextstep: files/export/formats/hdf5
---

{{< dbms_since "v9.0.0" >}}

An HDF5 path inside the file differs from its path on the database server. Put the file name in
the first argument to `READ` and the internal path in `dataset` or `group`. **Choose only one of these two options.**

| File structure | Selection | SQL result |
|---|---|---|
| Compound records in `/records` | [`dataset=/records`](#example-1) | The record fields become `id` and `v`. |
| `/table/id` and `/table/v` | [`group=/table`](#example-2) | Combine matching positions from arrays directly under the group into one row. |
| 5×2 matrix in `/matrix` | [`dataset=/matrix`](#example-4) | 5 rows with columns `C1` and `C2` |

For a new file, start with the [dataset list](#example-5) to check the paths and dimensions. Even
if two arrays share a group, confirm that their row positions refer to the same observations using
the source’s conventions.

<figure class="v2-figure">
<figcaption>Two layouts for the same five readings</figcaption>
<div class="flow-frame">
<svg role="img" aria-label="Compound records in records and the id and v arrays in the table group yield the same two columns." viewBox="0 0 760 238" xmlns="http://www.w3.org/2000/svg">
<title>Mapping HDF5 datasets and groups to SQL columns</title>
<rect x="18" y="20" width="315" height="83" rx="8" fill="var(--wash)" stroke="var(--line)"/>
<rect x="18" y="124" width="315" height="94" rx="8" fill="var(--wash)" stroke="var(--line)"/>
<text x="175" y="51">dataset=/records</text>
<text x="175" y="78" class="flow-detail">(1, 10)   (2, 20)   …   (5, 50)</text>
<text x="175" y="150">group=/table</text>
<text x="175" y="176" class="flow-detail">/table/id　[ 1, 2, 3, 4, 5 ]</text>
<text x="175" y="198" class="flow-detail">/table/v　[ 10, 20, 30, 40, 50 ]</text>
<g stroke="var(--a)" stroke-width="2" fill="none"><path d="M333 60 H382 Q395 60 395 73 V155 Q395 170 382 170 H333 M395 115 H470 m-8 -6 8 6 -8 6"/></g>
<rect x="472" y="20" width="265" height="198" rx="8" fill="var(--tint)"/>
<text x="605" y="49">SQL result · 5 rows</text>
<g stroke="var(--a)" stroke-width="1"><path d="M503 84 H707 M605 60 V199"/></g>
<text x="555" y="76">id</text><text x="655" y="76">v</text>
<text x="555" y="103" class="flow-detail">1</text><text x="655" y="103" class="flow-detail">10</text>
<text x="555" y="125" class="flow-detail">2</text><text x="655" y="125" class="flow-detail">20</text>
<text x="555" y="147" class="flow-detail">3</text><text x="655" y="147" class="flow-detail">30</text>
<text x="555" y="169" class="flow-detail">4</text><text x="655" y="169" class="flow-detail">40</text>
<text x="555" y="191" class="flow-detail">5</text><text x="655" y="191" class="flow-detail">50</text>
</svg>
</div>
<div class="flow-compact">
<div><strong>dataset=/records</strong><br>A record stores id and v together.</div>
<div><strong>group=/table</strong><br>The first element of each array yields one row with ID 1 and value 10.</div>
</div>
<p>The two paths store the same observations differently. Either path yields five rows with a total of 150.</p>
</figure>

## Prepare the exercise {#prepare-the-exercise}

Extract the [exercise files](/assets/dbms-v2/en/9.0/dfq/samples.zip) into an empty `/srv/dfq` directory
on the **DB server**. If you change the directory, replace `/srv/dfq` in the SQL as well. [Check the connection and permissions](/dbms-v2/files/read/getting-started/),
then run one statement at a time.

Use a package with HDF5 support. The first query reads `/records` in `sensor.h5`, and the second
reads `/table`. These are two layouts for the same observations. In the basic sensor sample, `id`
runs from 1 to 5 and `v` is 10 times the ID. The IDs sum to 15 and the readings to 150.

<a id="example-1"></a>

### 1. Read and aggregate dataset records {#1-read-and-aggregate-dataset-records}

Each record in `/records` maps to one SQL row. Read its `id` and `v` fields as columns and sum `v`.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/sensor.h5', 'format=hdf5', 'dataset=/records',
 'parallel=false') ;
```

| N | TOTAL |
| --- | --- |
| 5 | 150 |

1 row returned · [Download SQL](/assets/dbms-9.0/dfq/hdf5/01.sql)

## Find an example by task {#find-an-example-by-task}

| Purpose | Settings combined | Example |
|---|---|---|
| Read and aggregate dataset records | `format`, `dataset`, `parallel` | [Example 1](#example-1) |
| Combine datasets in a group as columns | `format`, `group`, `source.consistency` | [Example 2](#example-2) |
| Select dataset fields and set their types | `format`, `dataset`, `project.key`, `project.reading`, `type.key` | [Example 3](#example-3) |
| Read the first three rows of a matrix dataset | `format`, `dataset`, `parallel` | [Example 4](#example-4) |
| List datasets and groups | `format`, `mode`, `view` | [Example 5](#example-5) |
| SQL schema of the selected dataset | `format`, `dataset`, `mode`, `view` | [Example 6](#example-6) |
| Preserve a logical row as an envelope | `format`, `dataset`, `columns`, `target`, `row` | [Example 7](#example-7) |

[All options](#all-format-options) · [Errors and fixes](#errors-and-fixes) · [Types and structure](#type-structure-and-representation-rules)
· [Extract bytes](#field-bytes) · [Restore arrays from COPY output](#read-copy-array)

Long results show only the first rows. The count refers to all rows returned.

## File and query target {#file-and-query-target}

```text
sensor.h5
 ├─ /records        → dataset=/records → compound id/v, 5 rows
 ├─ /table
 │   ├─ id [5]      ┐
 │   └─ v  [5]      ┴→ group=/table → id/v, 5 rows
 └─ /matrix [5,2]   → dataset=/matrix → C1/C2

 mode=inspect + view=datasets → list internal paths
```

## Combine options {#combine-options}

<a id="example-2"></a>

### 2. Combine datasets in a group as columns {#2-combine-datasets-in-a-group-as-columns}

Match rows by the first axis of the datasets directly under the group.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/sensor.h5', 'format=hdf5', 'group=/table',
 'source.consistency=strong') ;
```

| N | TOTAL |
| --- | --- |
| 5 | 150 |

1 row returned · [Download SQL](/assets/dbms-9.0/dfq/hdf5/02.sql)

<a id="example-3"></a>

### 3. Project dataset fields and set their types {#3-project-dataset-fields-and-set-their-types}

Distinguish the source path from the output alias.

```sql
SELECT key,reading
FROM READ('/srv/dfq/sensor.h5', 'format=hdf5', 'dataset=/records',
 'project.key=id',
 'project.reading=v',
 'type.key=LONG') ORDER BY key LIMIT 3;
```

| key | reading |
| --- | --- |
| 1 | 10 |
| 2 | 20 |
| 3 | 30 |

3 rows returned · [Download SQL](/assets/dbms-9.0/dfq/hdf5/03.sql)

<a id="example-4"></a>

### 4. Read the first three rows of a matrix dataset {#4-read-the-first-three-rows-of-a-matrix-dataset}

`/matrix` has shape `[5,2]`. The first axis has length 5, the row count. The second has length
2, the column count. This example sorts by `C1` and returns just the first three rows.

```sql
SELECT C1,C2
FROM READ('/srv/dfq/sensor.h5', 'format=hdf5', 'dataset=/matrix',
 'parallel=false') ORDER BY C1 LIMIT 3;
```

| C1 | C2 |
| --- | --- |
| 0 | 1 |
| 2 | 3 |
| 4 | 5 |

3 rows returned · [Download SQL](/assets/dbms-9.0/dfq/hdf5/04.sql)

<a id="example-5"></a>

### 5. List datasets and groups {#5-list-datasets-and-groups}

Check the internal paths and types before selecting.

```sql
SELECT DATASET,KIND,DTYPE,SHAPE
FROM READ('/srv/dfq/sensor.h5', 'format=hdf5', 'mode=inspect',
 'view=datasets') ;
```

The first 3 of the 6 result rows are shown.

| DATASET | KIND | DTYPE | SHAPE |
| --- | --- | --- | --- |
| / | group | none | [] |
| /matrix | dataset | int64 | [5,2] |
| /records | dataset | compound | [5] |

6 rows returned · [Download SQL](/assets/dbms-9.0/dfq/hdf5/05.sql)

<a id="example-6"></a>

### 6. SQL schema of the selected dataset {#6-sql-schema-of-the-selected-dataset}

HDF5’s original data type (`dtype`) may differ from the type returned by SQL.

```sql
SELECT COLUMN_NAME,SQL_TYPE
FROM READ('/srv/dfq/sensor.h5', 'format=hdf5', 'dataset=/records',
 'mode=inspect',
 'view=columns') ORDER BY COLUMN_ORDINAL;
```

| COLUMN_NAME | SQL_TYPE |
| --- | --- |
| id | LONG |
| v | LONG |

2 rows returned · [Download SQL](/assets/dbms-9.0/dfq/hdf5/06.sql)

<a id="example-7"></a>

### 7. Preserve a logical row as an envelope {#7-preserve-a-logical-row-as-an-envelope}

Preserve the original structure of a compound record.

```sql
SELECT DATA
FROM READ('/srv/dfq/sensor.h5', 'format=hdf5', 'dataset=/records',
 'columns=envelope',
 'target=rows',
 'row=0') ;
```

| DATA |
| --- |
| {"id":"1","v":"10"} |

1 row returned · [Download SQL](/assets/dbms-9.0/dfq/hdf5/07.sql)

## Return a numeric array {#return-a-numeric-array}

Read a numeric array field from a compound record or a supported variable-length numeric dataset.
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
TO FILE '/tmp/mb90_round.h5' FORMAT HDF5;
SELECT b, d, t, l FROM READ('source=/tmp/mb90_round.h5', 'format=hdf5',
    'group=/','nan_as_null=true','fill_value_as_null=true');
```

| b | d | t | l |
|---|---|---|---|
| true | 2024-02-29 | 09:30:00.123456789 | 2024-02-29 09:30:00.123456789 |

[Storage types by format](/dbms-v2/files/export/types/#file90)

## Read field bytes as BINARY {#field-bytes}

Prepare the separate files from the [binary data exercise](/dbms-v2/files/read/#binary-lab)
and use `TO_HEX` to inspect the bytes.

```sql
SELECT TO_HEX("VALUE")
FROM READ(
    '/srv/dfq/binary/samples/sensor.h5', 'format=hdf5', 'dataset=/num',
    'type.VALUE=BINARY'
);

SELECT TO_HEX("VALUE")
FROM READ(
    '/srv/dfq/binary/samples/sensor.h5', 'format=hdf5', 'dataset=/fixed',
    'type.VALUE=BINARY'
);
```

Byte order and fixed-width padding follow the file type. The big-endian integer 123 in `num` is `0000007B`.
The `fixed` field returns `61006200`, including the embedded and trailing zeros.

You can read fixed arrays, fixed-size records, variable-length strings and VLEN data with fixed-width
elements. For a record containing variable references or a group of multiple datasets, select a
dataset or subfield. The entire container cannot be read as one value.

## Read numeric arrays written by COPY {#read-copy-array}

This example uses a different input from the basic sensor sample in `/srv/dfq`. Run the following
COPY example first to create an array file in `/srv/export`. [Export and restore numeric arrays](/dbms-v2/files/export/formats/hdf5/#array-export)

```sql
SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.h5', 'format=hdf5',
    'group=/')
ORDER BY id;
```

READ restores the element type and upper bound recorded by Machbase.

## Errors and fixes {#errors-and-fixes}

### Unsupported option {#unsupported-option}

```sql
SELECT *
FROM READ('/srv/dfq/sensor.h5',
 'format=hdf5',
 'dataset=/records',
 'unknown_option=true');
```

Expect `INVALID_OPTION`. Remove `unknown_option` and check spelling and case in the [options table](#all-format-options).

[Download SQL for the error example](/assets/dbms-9.0/dfq/hdf5/08.sql)

### Format or selection error {#format-or-selection-error}

```sql
SELECT *
FROM READ('/srv/dfq/bad.h5',
 'format=hdf5');
```

Expect `CORRUPT_DATA`. The sample `bad.h5` is intentionally damaged. Download the source again
or use a valid exercise file.

[Download SQL for the error example](/assets/dbms-9.0/dfq/hdf5/09.sql)

## All format options {#all-format-options}

| Option | Default | Allowed values and range | Role |
|---|---|---|---|
| `dataset` | Not specified | See the format rules | HDF5 dataset path starting with / |
| `group` | Not specified | See the format rules | HDF5 group path starting with / |
| `nan_as_null` | false | true, false | Convert all NaNs to SQL NULL before type conversion, including genuine NaNs. |
| `fill_value_as_null` | false | true, false | Read a numeric dataset’s explicit `_FillValue` as NULL if the types match. |
| `names` | Not specified | A comma-separated list using CSV quoting | Names the output columns in source order |
| `type.*` | Not specified | VARCHAR,TEXT,SHORT,INTEGER,LONG,USHORT,UINTEGER,ULONG,FLOAT,DOUBLE,BOOLEAN,DECIMAL,NUMERIC,DATETIME,TIMESTAMP,JSON,BINARY,VARBINARY,DATE,TIME,LOCAL_TIMESTAMP | SQL type per column. Replace `*` with a column name. |
| `filename` | false | true / false | Add a column for the source filename |
| `sources` | Not specified | Comma-separated list. Use double quotes where needed. | Ordered file list. Do not combine with positional paths or `source`. |
| `union_by_name` | true | true / false | Column matching across inputs. See the format-specific restrictions. |
| `on_error` | error | error,skip | Handles recoverable conversion errors on complete rows. Other corruption still causes an error. |
| `parallel` | auto | auto / false (sequential execution) | See supported combinations below |
| `threads` | 1 | 1~32 | Maximum workers. Some formats may run sequentially. |
| `max_value_bytes` | 67108864 | 1~2147483647 | Maximum bytes per logical value and read chunk, separate from the overall working budget |

See [common READ options](/dbms-v2/files/read/read-options/) for `mode`, `columns`, `target`, `row`, `field`, `project.*`, `column.*`, `source`,
and `raw`. Even when `parallel` is available, parallel execution depends on the format and input.
Check [`view=capabilities`](/dbms-v2/files/read/inspect/#inspect-by-task) for the operations supported
by this file.

## Precedence and allowed combinations {#precedence-and-allowed-combinations}

- Choose `dataset` or `group` and specify an internal path starting with `/`.
- `group` combines only the datasets immediately below the group into columns.
- Both `parallel=auto` and `parallel=false` run sequentially. `true` is unsupported.
- External links, virtual datasets (VDS), external raw data storage, and arbitrary dynamically loaded plugins are unsupported.

To [read multiple files](/dbms-v2/files/read/multiple-files/#format-rules), list each URI using the same scheme. Globs apply only to plain paths.
Check that the selected arrays have compatible data types and dimensions across files.

## Type, structure and representation rules {#type-structure-and-representation-rules}

### Map a dataset to rows and columns {#map-a-dataset-to-rows-and-columns}

| Original dataset | SQL rows | Default columns |
|---|---:|---|
| scalar |1 row | VALUE |
| 1D `(N)` |N rows | VALUE |
| 2D numeric array `(N,M)` |N rows | C1 … CM |
| 3D or higher `(N,…)` |N rows | VALUE containing the array over the remaining axes |
| Compound record |Along the first axis | One column per member. Nested records and array members use JSON or TEXT. |
| Zero-length first axis or null dataspace |0 rows | Columns from the declared dtype |
| `(N,0)` |N rows | An empty array value |

Select `dataset` or `group` first, then choose columns by dimension and field. Compare the original
and SQL types in [example 6](#example-6).

### Select a dataset or group {#select-a-dataset-or-group}

A dataset is an array or a collection of records. A group is like a folder that contains datasets.

`dataset` and `group` are mutually exclusive. Both paths start with `/` and are case-sensitive.
Selecting a group with dataset or a dataset with group raises an error.

If the file contains **one distinct dataset**, you may omit the selection. Internal links to that
dataset count as aliases.

For data queries on a file with multiple distinct datasets, select a dataset or group. Use `mode=inspect, view=columns`
with the selection options to inspect the resulting SQL columns for a specific dataset.

To inspect the file by name alone, use DESC. What DESC returns depends on the file’s contents.

- With one distinct dataset, the output retains the usual NAME, TYPE_NAME and COLUMN_SIZE description.
- With 0 distinct datasets or more than one, DESC automatically lists DATASET, KIND, DTYPE, and SHAPE. [Example 5](#example-5) shows the actual output for the supplied file with only whitespace and line breaks adjusted.

Hard and soft links that alias a dataset count as one dataset.

Keep these points in mind when reading the structure listing.

- DTYPE identifies the original HDF5 type. Check the SQL return type separately.
- Structure inspection does not convert long strings or reference payloads to native SQL values.
- File corruption, permission problems, and resource errors are still reported during inspection.

To retrieve the same description in SQL, use `mode=inspect, view=describe`. To request the complete
HDF5 structure explicitly, use `mode=inspect, view=structure`. Both follow the dataset selection
rules for regular READ queries and explicit `view=columns`.

Detection uses the HDF5 signature, including a signature after a user block. A valid HDF5 file
is readable even with a `.bin` extension. To specify the format explicitly, add `'format=hdf5'`.

This applies to HDF5 only. HDF4 is unsupported.

You can also use a fixed profile. Repeating an option already set by the profile in the same call
can raise OPTION_CONFLICT.

### How an array becomes rows and columns {#how-an-array-becomes-rows-and-columns}

For instance, a first row of `[1,10,-1]` in `/matrix` yields C1=1, C2=10, and C3=-1.

With group, READ combines **only direct child datasets**. It does not traverse subgroups recursively
to combine their contents.

- Non-scalar datasets must have equal lengths along the first axis. Otherwise READ returns SCHEMA_MISMATCH.
- A scalar dataset repeats its value on every row. If all datasets are scalar, the result has 1 row.
- A group without direct child datasets raises INVALID_OPTION.

A group’s `state[N,2]` expands to `state.C1` and `state.C2`. Columns follow dataset names in UTF-8
byte order, then member order, then array column order.

### Choose column names and fields {#choose-column-names-and-fields}

In SQL, enclose a column name containing a dot in double quotes, as in `"state.C1"`. In a READ
path, distinguish **a single key containing a dot** from a nested path.

Follow these rules when using `names`.

- Supply one name per output column. If `filename=true` is set, include the virtual filename column in the count.
- Duplicate names after aliasing cause an error even if they differ in case.
- Use the name **after aliasing** in `type.*`.
- Separate names with commas. If a name includes a comma, apply the usual CSV quoting rules used by READ.

### SQL types and large values {#sql-types-and-large-values}

HDF5 declares a dtype, so ordinary numeric types are known without sampling strings. The SQL return
type can differ from the original dtype.

Only standard IEEE 32-bit and 64-bit floating-point values can be read natively. Setting `type.*=DOUBLE`
does not automatically convert 16-bit or 128-bit IEEE values or nonstandard precision and exponent
layouts. Inspect the metadata or use a supported fixed-width raw byte representation.

An enum is read as bool only for the standard mapping of FALSE=0 and TRUE=1. Other enums retain
their original integer codes and labels.

Use type.* to override the default return type. This leaves the original dtype, enum labels, and
byte order unchanged.

SQL integer types reserve some values for NULL. These cannot be returned as ordinary integers.
Examples include the minimum LONG and the maximum ULONG.

When widening an 8-bit input to SHORT or USHORT, the reader checks the NULL reservation for **the widened SQL type**.
A collision raises NATIVE_VALUE_UNREPRESENTABLE without silently converting the value to NULL.

To read those values, choose VARCHAR, TEXT, DECIMAL, an envelope, or a supported raw representation
that fits the value.

The reader does not silently replace these values with NULL.

- The reader distinguishes NaN, Inf and floating-point values reserved for SQL NULL.
- A fill value of 0 alone does not cause conversion to SQL NULL.
- An empty string and an empty array are distinct from NULL.
- If a string contains a NUL that SQL cannot represent, the reader will not silently truncate it.

The default type for a large compound value depends on a **conservative upper bound for its JSON length**
estimated from dtype and shape. Fixed arrays and objects that may exceed 32,768 bytes, and variable-length
(VLEN) compound values with no known bound, can map to TEXT.

Even a small row can therefore have a TEXT return type.

Native SQL integer columns return integers. Canonical JSON in an envelope can use decimal strings
to preserve 64-bit integer precision.

The examples here therefore extract the value with `JSON_EXTRACT_STRING` before converting it to
LONG or another type.

### Inspect the schema and attributes {#inspect-the-schema-and-attributes}

Use view=columns for the SQL result columns and mode=schema for the original logical fields.

Use meta.hdf5.attributes to include attributes from the selected dataset or group. This field is
TEXT containing JSON, so you can extract values with the existing JSON functions.

In the sample `sensor.h5`, `/table` has the attribute `run=7`. To inspect the unit on `/table/id`
itself, select that dataset.

You can also use the paths `meta.hdf5.dataset`, `meta.hdf5.group`, and `meta.hdf5.file_row`.

- The name for the unselected object kind is NULL. For example, selecting by `dataset` makes `meta.hdf5.group` NULL.
- `file_row` is the zero-based row number **within the current file**. Each file has its own numbering, even when reading several together.

You can also query each object’s attributes in the catalog.

Opening a file fixes its attributes for the current execution. On the next Execute of the same
prepared statement, the reader uses the newly opened file’s attributes. If a change in dtype, shape
or enum declaration invalidates the current schema, prepare the statement again after SCHEMA_CHANGED.

The reader does not automatically follow references in array, VLEN, or compound attributes, including
standard dimension-scale attributes such as DIMENSION_LIST. Metadata keeps the original type and
markers such as `unsupported`, `unsupported_type`, and `reason`. Such an attribute does not block
queries on a valid numeric dataset. If the dataset’s own dtype includes an unsupported member,
the datasets listing shows NATIVE_SUPPORT as no.

Use the default mode=data to read values. Other modes inspect the structure, expand selected values,
or retrieve bytes.

`row` is the **zero-based source row number** before `WHERE` and `LIMIT` are applied. Specify `target=rows`
as well. Array indexes also start at 0.

With columns=envelope, the output includes DATA, `_SOURCE`, `_TARGET`, `_ROW`, `_META`, and `_REFS`
in place of the default SQL columns. Common `_TIME_NS` and `_CLOCK` columns are also present, but
HDF5 numbers and attributes do not automatically supply timestamps. Check `_REFS` for references
that let you retrieve DATA exceeding the cell limit.

The @read/catalog metadata target provides original type definitions and reader details, @read/inventory
lists targets, and @read/diagnostics provides descriptions and diagnostics. Specify columns=envelope
when reading data from these targets.

Use `mode=inspect, view=datasets` to list paths to HDF5 datasets. `mode=list` lists READ targets
instead. A file with multiple datasets also requires a dataset or group selection for list and
schema queries.

### Return original bytes as BINARY {#return-original-bytes-as-binary}

In mode=raw, `_CONTENT` is **BINARY**. Distinguish reconstructing the entire file from reading
one value’s bytes.

Receive `_CONTENT` as binary and concatenate the chunks in `_OFFSET` order. `_LENGTH` gives the
chunk size. `_LAST`=1 marks the last chunk. `_TOTAL_SIZE` is present when the total size is known.
Set raw.chunk_bytes from 1 byte to 1 MiB.

hdf5_bytes contains the uncompressed bytes of a logical value. It is not a standalone .h5 file.
Decode the value according to dtype, shape, and byte order. This also works for images and sound
stored as fixed-width numeric arrays, but it does not decode image, video, or audio codecs.

For a full compound row, the reader keeps the original itemsize and member offsets and fills padding
with zeros. These padding bytes are reconstructed. Because a group has no single dtype, hdf5_bytes
is unavailable for an entire group. Request canonical JSON for the whole group or select a field
for fixed-width bytes.

Memory pointers for VLEN strings, arrays, and object or region references are never returned as
data bytes. If native SQL cannot represent a high-precision numeric value, a supported fixed-width
type may still be read as raw bytes. An unsupported raw representation raises UNSUPPORTED_FORMAT.

### Read a value again by reference {#read-a-value-again-by-reference}

For values that support fixed-width byte access, `_REFS` also lists the raw_hdf5 operation. DATA
still contains small values.

Run the SQL returned by the reader to fetch `_CONTENT` chunks. Use the supplied example_sql and
query_args to retain the selection path and source, schema, and mapping checks. You can also list
available operations with mode=inspect, view=ref_operations.

A reference issued by READ does not dereference arbitrary HDF5 objects. For HDF5 object and region
reference dtypes, the reader provides metadata only and does not follow the references automatically.

### Multiple files and SQL queries {#multiple-files-and-sql-queries}

Apply the same internal path to several files. List positional file arguments before options.

You can also supply sources=a.h5,b.h5. READ preserves explicit input order. A glob uses the file
list established at prepare time. Use SQL ORDER BY for deterministic result order. Glob expansion
applies to a single source pattern. Each item in a positional list or a sources list must be an
actual path. A list of patterns such as READ('a*.h5', 'b*.h5') is unsupported.

The default union_by_name=true combines compatible columns by name. If a file lacks a column, its
rows receive NULL for that column. With false, column count, order, and types must match. A matching
name does not automatically convert different dtypes.

For compatible files with different byte orders or enums, original type information is retained
per file. Match the type_id in detailed `_META`.types with the catalog definitions to find the
original type for the current row. The schema and mapping checks also detect a declaration change
limited to the second file.

With filename=true, the virtual column contains the actual path. Use names to distinguish it from
a source field with the same name. The virtual filename column accepts only VARCHAR or TEXT as
the return type.

Use READ with WHERE, aggregate functions, GROUP BY, JOIN, CTEs and UNION ALL.

### Error handling, privileges and limits {#error-handling-privileges-and-limits}

The default is on_error=error. The skip option applies only to recoverable native conversion errors
in complete source rows. Errors in SQL functions, expressions or separate projection output conversions
can still occur. Permission, file I/O, compression, corruption, resource and cancellation errors
cannot be skipped.

Use the rejects view to inspect rows with recoverable source conversion errors. Enclose ROW in
double quotes in SQL.

Ordinary users need READ privileges on the directory. An administrator grants or revokes them with
the standard syntax.

On Windows, use a local NTFS path with a drive letter such as `E:/data` for an ordinary user’s
directory READ grant. Grants on a drive root, UNC and device paths, reparse points, junctions,
symlinks, SUBST drives, ADS, and case-sensitive directories are rejected. Replace `/data` in the
examples with a real server path. On Windows, `/data` does not denote a Unix absolute path.

Even below these maxima, a request can fail if it exceeds the working or metadata budget.

The statement memory budget includes SQL, variable-length data (VLEN), and working buffers. Temporary
allocations by the HDF5 library, for example when handling attributes, can fall outside this budget.

The reader does not support external links, virtual datasets (VDS), external raw storage, family
or multi drivers, arbitrary dynamically loaded plugins, or reads that depend on active SWMR. It
limits cycles and depth when following internal hard and soft links. If unsupported objects appear
in the listing, you can still query a supported dataset explicitly. Attributes with unit or time
information do not automatically create a timestamp column.

<a id="dfe--copy"></a>

## Read the exported file back {#read-the-exported-file-back}

Create `/srv/export/out.h5` in the [export exercise](/dbms-v2/files/export/formats/hdf5/) before
running this query. Expect 4 rows, 3 valid values, a sum of 30, and a mean of 10.

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.h5',
              'format=hdf5', 'group=/', 'nan_as_null=true',
              'fill_value_as_null=true');
```

[COPY → HDF5](/dbms-v2/files/export/formats/hdf5/) · [Convert files with DFQ and DFE](/dbms-v2/files/export/conversion/)

## Related pages {#related-pages}

- [Checking structure and columns](/dbms-v2/files/read/inspect/)
- [Extract structured values and original bytes](/dbms-v2/files/read/extract/)
- [Privileges and operations](/dbms-v2/files/read/operations/)
