---
type: docs
title: '12.4.9 HDF5'
weight: 90
toc: true
aliases:
  - /dbms-9.0/dfq/formats/hdf5/
---

{{< dbms_since "v9.0.0" >}}

Queries a single dataset, or the immediate datasets of one group bound together as columns. The sample
holds /records, /table/id, /table/v, and /matrix.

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

File datatype byte order and fixed-length padding are preserved. Big-endian 123 in `num` yields
`0000007B`. The value of `fixed` is `61006200`, including embedded and trailing zeros.

Fixed arrays, fixed-size records, variable strings and VLEN data with fixed-width elements are
supported. For records with variable references or groups of datasets, choose a dataset or child
field instead of the entire container.

## Read numeric arrays written by COPY {#read-copy-array}

This query uses a separate input file. Create it with the linked COPY example first.
[Export and restore numeric arrays](../../../dfe/formats/hdf5/#array-export)

```sql
SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.h5', 'format=hdf5',
    'group=/')
ORDER BY id;
```

READ restores the element type and upper bound recorded by Machbase.

## Quick Lookup by Task

| Purpose | Settings combined | Example |
|---|---|---|
| Dataset records and aggregates | `format`, `dataset`, `parallel` | [Example 1](#example-1) |
| Combining a group's datasets as columns | `format`, `group`, `source.consistency` | [Example 2](#example-2) |
| Projecting a dataset's fields and setting types | `format`, `dataset`, `project.key`, `project.reading`, `type.key` | [Example 3](#example-3) |
| Querying the first row of a matrix dataset | `format`, `dataset`, `parallel` | [Example 4](#example-4) |
| Exploring the dataset and group listings | `format`, `mode`, `view` | [Example 5](#example-5) |
| The SQL schema of the selected dataset | `format`, `dataset`, `mode`, `view` | [Example 6](#example-6) |
| Preserving a logical row as an envelope | `format`, `dataset`, `columns`, `target`, `row` | [Example 7](#example-7) |

## The File and the Query Target

```text
sensor.h5
 ├─ /records        → dataset=/records → compound id/v, 5 rows
 ├─ /table
 │   ├─ id [5]      ┐
 │   └─ v  [5]      ┴→ group=/table → id/v, 5 rows
 └─ /matrix [5,2]   → dataset=/matrix → C1/C2

 mode=inspect + view=datasets → explore the internal paths
```

## All Format Options

| Option | Default | Allowed values and range | Role |
|---|---|---|---|
| `dataset` | Not specified | The string and type rules described below | An HDF5 dataset path beginning with / |
| `group` | Not specified | The string and type rules described below | An HDF5 group path beginning with / |
| `nan_as_null` | false | true, false | Convert all NaNs to SQL NULL before type conversion, including genuine NaNs. |
| `fill_value_as_null` | false | true, false | Apply the explicit, same-type `_FillValue` of a numeric dataset. |
| `names` | Not specified | A comma-separated list using CSV quoting | Names the output columns in source order |
| `type.*` | Not specified | VARCHAR,TEXT,SHORT,INTEGER,LONG,USHORT,UINTEGER,ULONG,FLOAT,DOUBLE,BOOLEAN,DECIMAL,NUMERIC,DATETIME,TIMESTAMP,JSON,BINARY,VARBINARY,DATE,TIME,LOCAL_TIMESTAMP | The SQL type per column. Put the column name in place of * |
| `filename` | false | true / false | Adds a column with the source file name |
| `sources` | Not specified | A comma-separated list using CSV quoting | An ordered file list. Positional; must not be mixed with source |
| `union_by_name` | true | true / false | The column-combining policy across several inputs. Check the per-reader constraints below |
| `on_error` | error | error,skip | How to handle conversion errors in recoverable, complete rows. Not a way to ignore corruption wholesale |
| `parallel` | auto | auto / false (sequential execution) | The execution policy. Check the supported combinations below |
| `threads` | 1 | 1~32 | The upper bound on workers. Some readers create no parallel workers |
| `max_value_bytes` | 67108864 | 1~2147483647 | The byte limit on a logical value and a read chunk. Separate from the overall working budget |

The common mode, columns, target, row, field, project, column, source, and raw settings apply
together with [the READ common options](../../read-options/). The value lists in the table above are
input formats; values restricted by the constraints below cannot be executed on that reader. In
particular, the registered value list of parallel does not imply actual parallel processing support.
For per-view detail, check inspect's options and capabilities as well.

## Precedence and Permitted Combinations

dataset and group are mutually exclusive and are internal paths beginning with /. group combines the
immediate datasets. parallel=auto and false run sequentially, and true is not supported. External
links, VDS, external raw storage, and arbitrary dynamic plugins are not supported.

## Option Combination Examples

<a id="example-1"></a>

### 1. Dataset Records and Aggregates

Reads the fields of the selected compound dataset as columns.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/sensor.h5', 'format=hdf5', 'dataset=/records',
 'parallel=false') ;
```

Returned columns: `N`, `TOTAL`. Returned rows: 1.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| N | TOTAL |
| --- | --- |
| 5 | 150 |

[Download SQL](/assets/dbms-9.0/dfq/hdf5/01.sql)

<a id="example-2"></a>

### 2. Combining a Group's Datasets as Columns

Combines the rows using the first axis of the immediate datasets.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/sensor.h5', 'format=hdf5', 'group=/table',
 'source.consistency=strong') ;
```

Returned columns: `N`, `TOTAL`. Returned rows: 1.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| N | TOTAL |
| --- | --- |
| 5 | 150 |

[Download SQL](/assets/dbms-9.0/dfq/hdf5/02.sql)

<a id="example-3"></a>

### 3. Projecting a Dataset's Fields and Setting Types

Distinguishes the source path from the output alias.

```sql
SELECT key,reading
FROM READ('/srv/dfq/sensor.h5', 'format=hdf5', 'dataset=/records',
 'project.key=id',
 'project.reading=v',
 'type.key=LONG') ORDER BY key LIMIT 3;
```

Returned columns: `key`, `reading`. Returned rows: 3.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| key | reading |
| --- | --- |
| 1 | 10 |
| 2 | 20 |
| 3 | 30 |

[Download SQL](/assets/dbms-9.0/dfq/hdf5/03.sql)

<a id="example-4"></a>

### 4. Querying the First Row of a Matrix Dataset

The matrix's first axis gives the SQL rows.

```sql
SELECT C1,C2
FROM READ('/srv/dfq/sensor.h5', 'format=hdf5', 'dataset=/matrix',
 'parallel=false') ORDER BY C1 LIMIT 3;
```

Returned columns: `C1`, `C2`. Returned rows: 3.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| C1 | C2 |
| --- | --- |
| 0 | 1 |
| 2 | 3 |
| 4 | 5 |

[Download SQL](/assets/dbms-9.0/dfq/hdf5/04.sql)

<a id="example-5"></a>

### 5. Exploring the Dataset and Group Listings

Check the internal paths and types before selecting.

```sql
SELECT DATASET,KIND,DTYPE,SHAPE
FROM READ('/srv/dfq/sensor.h5', 'format=hdf5', 'mode=inspect',
 'view=datasets') ;
```

Returned columns: `DATASET`, `KIND`, `DTYPE`, `SHAPE`. Returned rows: 6.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| DATASET | KIND | DTYPE | SHAPE |
| --- | --- | --- | --- |
| / | group | none | [] |
| /matrix | dataset | int64 | [5,2] |
| /records | dataset | compound | [5] |

[Download SQL](/assets/dbms-9.0/dfq/hdf5/05.sql)

<a id="example-6"></a>

### 6. The SQL Schema of the Selected Dataset

The original dtype and the SQL carrier can differ.

```sql
SELECT COLUMN_NAME,SQL_TYPE
FROM READ('/srv/dfq/sensor.h5', 'format=hdf5', 'dataset=/records',
 'mode=inspect',
 'view=columns') ORDER BY COLUMN_ORDINAL;
```

Returned columns: `COLUMN_NAME`, `SQL_TYPE`. Returned rows: 2.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| COLUMN_NAME | SQL_TYPE |
| --- | --- |
| id | LONG |
| v | LONG |

[Download SQL](/assets/dbms-9.0/dfq/hdf5/06.sql)

<a id="example-7"></a>

### 7. Preserving a Logical Row as an Envelope

Preserves the original structure of a compound record.

```sql
SELECT DATA
FROM READ('/srv/dfq/sensor.h5', 'format=hdf5', 'dataset=/records',
 'columns=envelope',
 'target=rows',
 'row=0') ;
```

Returned columns: `DATA`. Returned rows: 1.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| DATA |
| --- |
| {"id":"1","v":"10"} |

[Download SQL](/assets/dbms-9.0/dfq/hdf5/07.sql)

## Errors and Resolutions

### Using an Unsupported Option

```sql
SELECT *
FROM READ('/srv/dfq/sensor.h5',
 'format=hdf5',
 'dataset=/records',
 'unknown_option=true');
```

Expected error: `INVALID_OPTION`. An unregistered option is not ignored but rejected with
INVALID_OPTION. Use the names in the option table.

[Download the error SQL](/assets/dbms-9.0/dfq/hdf5/08.sql)

### A Format or Selection Predicate Error

```sql
SELECT *
FROM READ('/srv/dfq/bad.h5',
 'format=hdf5');
```

Expected error: `CORRUPT_DATA`. A corrupted file is not a normal empty result. Check the source
format and the file contents.

[Download the error SQL](/assets/dbms-9.0/dfq/hdf5/09.sql)

## Detailed Rules for Types, Structure, and Representation

### Mapping a Dataset to Rows and Columns

| Original dataset | SQL rows | Default columns |
|---|---:|---|
| A scalar |1 row | VALUE |
| 1-D `(N)` |N rows | VALUE |
| A 2-D numeric array `(N,M)` |N rows | C1 … CM |
| 3-D or higher `(N,…)` |N rows | VALUE, holding the array of the remaining axes |
| A compound record |By the first axis | A column per member. Nested records and array members are JSON or TEXT |
| A first axis of 0, or a null dataspace |0 rows | The columns per the declared dtype |
| `(N,0)` |N rows | An empty array value |

This section explains how the structure and types of a query result are decided. File paths are
resolved by the DBMS server, and the options are each given as a `'name=value'` string as in any other
READ.

You will usually work through it in this order.

1. Choose the dataset or group to read.
2. Confirm how many rows and which columns that shape becomes.
3. Decide the column names and the fields you need.
4. Check the SQL return types and how large values are handled.

### Selecting a Dataset or a Group

A dataset is an array or a set of records. A group is like a folder holding datasets.

`dataset` and `group` cannot be specified together. Both paths begin with `/` and are case-sensitive.
Naming a group in the dataset option, or the reverse, is an error.

When the file holds **a single distinct dataset**, the selection can be omitted. Internal link aliases
of the same dataset are not counted as separate data.

When a data query finds several distinct datasets, select a dataset or a group. To check the SQL
columns of a particular dataset, use `mode=inspect, view=columns`, which takes the selection options.

To explore the structure from the file name alone, use DESC. What DESC returns varies with the file.

- With a single distinct dataset it shows the usual NAME, TYPE_NAME, and COLUMN_SIZE column
  description as it is.
- With zero or several distinct datasets it automatically returns a DATASET/KIND/DTYPE/SHAPE structure
  listing. The output of [Example 5](#example-5) takes this form, with only the whitespace and line
  breaks tidied from the actual result on the fixed sample.

Hard and soft link aliases count as the same dataset.

There are a few things to watch when reading the structure listing.

- DTYPE is HDF5's original type. Read it as distinct from the SQL return type.
- A structure query does not convert long strings and reference payloads into native SQL values.
- File corruption, permission, and resource errors are not hidden behind a successful structure query.

To receive the same description through SQL use `mode=inspect, view=describe`, and to receive HDF5's
whole structure explicitly use `mode=inspect, view=structure`. Both follow the dataset selection rules
of ordinary READ data and of an explicit `view=columns` as they are.

The format is detected from the HDF5 signature rather than the file name. A file with a `.bin`
extension is still read when it really is HDF5, and a signature after a user block is checked too. To
pin the format, add `'format=hdf5'`.

This applies to HDF5 only; HDF4 is not supported.

A fixed profile can be used as well. Re-specifying a setting the profile has decided in the same call
can raise an OPTION_CONFLICT.

### The Rules That Turn an Array into Rows and Columns

When the first row of `/matrix` is `[1,10,-1]`, for instance, you get C1=1, C2=10, and C3=-1.

Specifying a group combines **only its immediate datasets**. Subgroups are not combined recursively.

- The first-axis lengths of the non-scalar datasets must match. Otherwise it is a SCHEMA_MISMATCH.
- A scalar dataset repeats the same value on every row. When they are all scalars the result is 1 row.
- A group with no immediate datasets is an INVALID_OPTION.

A group's `state[N,2]` expands into `state.C1` and `state.C2`. The column order is the UTF-8 byte order
of the dataset names, then the member order, then the array column order.

### Column Names and Selecting the Fields You Need

In SQL, wrap a column name containing a dot in double quotes, as in `"state.C1"`. In a READ path too,
distinguish **a single key** containing a dot from a nested path.

Observe the following when using `names`.

- The count must equal the total number of output columns. With `filename=true`, the virtual filename
  column is included in that count.
- It is an error if names still collide once case is ignored after the aliases are applied.
- In `type.*`, use the name **after** the alias has been applied.
- The list is comma-separated. When a name itself contains a comma, it follows the same CSV quoting
  rules as any other READ.

### SQL Types and Large Values

HDF5 carries a dtype, so ordinary numbers are not guessed from string samples. Distinguish the original
dtype from the type returned to SQL.

The reals returned as native are only the standard IEEE 32- and 64-bit ones. IEEE 16-bit and 128-bit
values, and non-standard precision and exponent layouts, are not converted automatically even with
`type.*=DOUBLE`, so check such values through the metadata or the supported fixed-width raw bytes.

Interpreting an enum as a bool is likewise limited to the standard form where FALSE=0 and TRUE=1
correspond exactly. Any other enum preserves its original integer code and label.

Use type.* to change the default return type. The original dtype, enum labels, and byte order are not
changed by that setting.

A SQL integer has a reserved value denoting NULL, so that value cannot be returned as an ordinary
number. The minimum of LONG and the maximum of ULONG are such values.

When an 8-bit source is widened to SHORT or USHORT, the check is made against the reserved value of
**the SQL type after widening**.
A collision is a NATIVE_VALUE_UNREPRESENTABLE and is never turned into NULL arbitrarily.

When you must read such a value, choose whichever suits it among a VARCHAR/TEXT or DECIMAL return type,
the envelope, and the supported raw representations.

Values are never turned into NULL arbitrarily.

- NaN, Inf, and the reserved SQL NULL real are all distinguished from each other.
- A fill value is not turned into SQL NULL just because it is 0.
- An empty string and an empty array are distinct from NULL.
- Even when an internal NUL that a SQL string cannot represent remains, nothing is quietly truncated.

The default type of a large composite value is decided from a **conservative JSON length bound**
computed from the dtype and shape, not from the actual value size. Fixed arrays and objects that could
exceed 32,768 bytes, and VLEN composite values of indeterminate length, can become TEXT.

So the return type can be TEXT even when an actual row is small.

A SQL native integer is returned as an integer. In the canonical JSON of an envelope, however, an
integer can be represented as a decimal string to preserve 64-bit precision.

That is why the examples in this chapter extract with `JSON_EXTRACT_STRING` and then convert to LONG
and the like.

### Checking the Schema and Attributes

Check the SQL return columns with view=columns and the original logical fields with mode=schema.

Add the attributes of the selected dataset or group with meta.hdf5.attributes. It is TEXT holding JSON
content, and values can be extracted with the existing JSON functions.

The `/table` of the exercise sample `sensor.h5` has `run=7`. To see the unit of `/table/id` itself,
select that dataset.

The paths you can use alongside are `meta.hdf5.dataset`, `meta.hdf5.group`, and
`meta.hdf5.file_row`.

- The dataset or group name on the side that does not match your selection method is NULL. When you
  selected with `dataset`, for instance, `meta.hdf5.group` is NULL.
- `file_row` is a 0-based row number **within the current file**. It differs from the overall row
  number across several combined files.

The attributes of each object can be queried from the catalog too.

The attributes are read and fixed when the file is opened in the current execution. The next Execute of
the same prepared statement reads the attributes of the newly opened file. When a differing dtype,
shape, or enum declaration makes the existing schema unusable, a SCHEMA_CHANGED error is raised, so
prepare again.

Arrays, VLENs, and compound attributes holding references — such as the DIMENSION_LIST of a standard
dimension scale — are not dereferenced automatically. The original type and unsupported markers such as
`unsupported`, `unsupported_type`, and `reason` are preserved in the metadata. The presence of such an
attribute does not block querying a perfectly good numeric dataset. When the dataset's own dtype
contains an unsupported member, the NATIVE_SUPPORT in the datasets listing is shown as no.

An ordinary query uses the default mode=data. The other modes are for checking the structure, expanding
a selected value, and querying bytes.

row is a **0-based source row number**. It is a different option from WHERE or LIMIT, and when using
row, also state target=rows per the usual READ contract. Array indexes start at 0 as well.

columns=envelope returns DATA along with `_SOURCE`, `_TARGET`, `_ROW`, `_META`, `_REFS`, and so on,
instead of the default SQL columns. The common `_TIME_NS` and `_CLOCK` columns are present too, but no
time is inferred automatically from HDF5 numbers or attributes. When DATA exceeds the cell limit it can
be re-read through a reference, so check `_REFS` as well.

Among the metadata targets, @read/catalog provides the original type definitions and reader facts,
@read/inventory the target list, and @read/diagnostics the description and diagnostics. Specify
columns=envelope for a data query on these targets.

To list the dataset paths inside a file, use `mode=inspect, view=datasets`. Distinguish it from the
READ target list of `mode=list`. In a multi-dataset file, list and schema queries also require a
dataset or group selection.

### Receiving the Raw Bytes as BINARY

The `_CONTENT` of mode=raw is **BINARY**, not a string. Distinguish the following representations.

The client receives `_CONTENT` as binary and concatenates it in `_OFFSET` order. `_LENGTH` is that
chunk's size and `_LAST`=1 marks the last chunk. `_TOTAL_SIZE` is provided when the total size is
known. raw.chunk_bytes can be set from 1 byte up to 1 MiB.

hdf5_bytes is not a standalone .h5 file. It is the bytes of a decompressed logical value, so the client
interprets it according to the dtype, shape, and endianness. It can be used when images, audio, and the
like are stored as fixed-width numeric arrays, and it does not decode image, video, or audio codecs
automatically.

A whole compound row of a dataset keeps the original itemsize and member offsets, while the padding is
reconstructed as zeros. It must not be read as the source disk padding. A whole group has no single
dtype and so does not support hdf5_bytes. When you need the whole group use canonical JSON, and when
you need fixed-width bytes select an individual field.

The memory pointers of VLEN strings and arrays and of object and region references are not exposed as
bytes. Even when an ordinary high-precision number cannot be parsed as native, a raw alternative is
available where the type is a safe fixed width. An unsupported raw representation is rejected as
UNSUPPORTED_FORMAT.

### Re-Querying through a Reference

For a value that allows fixed-width byte access, the raw_hdf5 operation in `_REFS` is provided in
addition. The DATA of a small value is kept as it is too.

Running the returned SQL yields the `_CONTENT` chunks. Using the issued example_sql and query_args
preserves the selection path and the source, schema, and mapping guards. The operation list can also be
checked with mode=inspect, view=ref_operations.

Issuing a reference does not mean arbitrary HDF5 object references are dereferenced. The HDF5 object
and region reference dtypes provide metadata only and are not followed automatically.

### Several Files and SQL Composition

The same internal selection path applies to several files. List the positional file arguments before the
options.

A sources=a.h5,b.h5 list can be used as well. The stated source order is preserved, and a glob uses the
prepared file list. To fix the result order, state a SQL ORDER BY. A glob expands the pattern of a
single source, while each item among several positional arguments or in a sources list is an actual file
path. Expanding several patterns within one list, as in READ('a*.h5', 'b*.h5'), is not supported.

union_by_name=true is the default. Columns with the same name and compatible types are combined, and a
column absent from a particular file is NULL on that file's rows. With false, the column count, order,
and types must match. A differing dtype is never converted arbitrarily just because the name matches.

Files of compatible mixed endianness or enums also preserve their original type information per file.
Linking the type_id in the detailed `_META`.types with the catalog definitions finds the original
definition for the current row. A declaration change in only the second file is still reflected in the
schema and mapping guards.

The virtual column of filename=true holds the actual file path. When it collides with an original field
of the same name, separate them with names. The return type of the virtual filename can be set only to
VARCHAR or TEXT.

READ is used together with WHERE, aggregates, GROUP BY, JOIN, CTE, and UNION ALL.

### Error Handling, Privileges, and Limits

on_error=error is the default. skip applies only to a recoverable native conversion error in a complete
source row. It is not a setting that ignores errors in SQL functions and expressions, or in a separate
projection output conversion, wholesale. Privilege, file I/O, compression, corruption, resource, and
cancellation errors are not skipped.

To inspect the rows with recoverable source conversion errors separately, use the rejects view. Wrap ROW
in double quotes in SQL.

An ordinary user needs directory READ privileges. An administrator grants or revokes them with the usual
syntax.

Directory READ privileges for an ordinary Windows user use a local NTFS path including the drive, such
as `E:/data`. Paths that cannot be authorized safely — a grant on a drive root itself, UNC and device
paths, reparse points, junctions, symlinks, SUBST drives, ADS, and case-sensitive directories — are
rejected. Replace the `/data` in the examples with your actual server path, and do not assume on Windows
that `/data` is a Unix absolute path.

Even within the maxima above, a request can be rejected earlier depending on the working and metadata
budgets.

The SQL, VLEN, and working buffers are charged to the budget, but an exact statement hard limit over the
whole official HDF5 internal heap is not guaranteed. The internal temporary allocation of an attribute
VLEN cannot use the public DXPL callback and is therefore limited to copying and releasing
immediately.

External links, VDS, external raw storage, the family and multi drivers, arbitrary dynamic plugins, and
dependence on active SWMR are not supported. Internal hard and soft links are traversed with cycle and
depth limits. Unsupported objects are left in the listings and diagnostics, and a perfectly good dataset
can be queried by naming it explicitly. Attributes carrying unit and time information are not
interpreted automatically as a timestamp type.


## Related Documents

- [Checking structure and columns](../../inspect/)
- [Extracting structured values and raw text](../../extract/)
- [Privileges and operations](../../operations/)

## Returning a Numeric Array

Reads a compound numeric array field and the supported variable-length numeric datasets.
State the return type as, for example, `type.payload=DOUBLE[65536]`. For how a nested array or an
input beyond the declared bound is handled, see
[READ's numeric list conversion](../../read-options/#typed-numeric-array).

## DFE · COPY

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.h5',
              'format=hdf5', 'group=/', 'nan_as_null=true',
              'fill_value_as_null=true');
```

[COPY → HDF5](/dbms/dfe/formats/hdf5/) · [13.8 Converting files with DFQ and DFE](/dbms/dfe/conversion/)

## Read time columns

{{< dbms_since "v9.0.0" >}}

Read local appointments as `LOCAL_TIMESTAMP`. Use DATETIME for readings with an offset.

[File column types](../../read-options/#file90)

### Check precision with COPY and READ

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

[Storage types by format](../../../dfe/types/#file90)
