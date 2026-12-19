---
type: dbms
title: Preserve types, NULLs, and arrays
weight: 50
toc: true
description: Choose an output format and verify missing values, precision, element order, and date semantics.
nextstep: files/export/formats
aliases:
  - /dbms/dfe/types/
  - /dbms-9.0/dfe/types/
---

{{< dbms_since "v9.0.0" >}}

After export, compare the following properties as well as the original row count and column names.
When sharing files with both text and numbers, check how the receiving tool converts values automatically.

| What to preserve | Read and write settings |
|---|---|
| SQL NULL and the string `NULL` | Check CSV quoting and `null_values=NULL`. |
| DECIMAL precision and scale | Use [Parquet](/dbms/files/export/formats/parquet/). |
| Numeric zero and missing values | Compare [scalar NULL and NaN](#scalar-null). |
| Whole arrays, empty arrays, and NULL elements | Check structure and length in the [numeric array example](#numeric-arrays). |
| Individual axes in external tools | Use [one HDF5 column per axis](#hdf5-array). |
| Fractional seconds and local clock readings | Check [date and time storage types](#file90). |

Output is UTF-8 text with LF line endings. DECIMAL uses fixed-point notation, DATETIME uses UTC
ISO timestamps with 9 fractional digits, and binary values use lowercase hexadecimal. Invalid UTF-8
and nonfinite floating-point numbers raise errors before the file is saved.

## CSV / TSV {#csv--tsv}

The table assumes `header=true` and `null_values=NULL` with `allow_quoted_nulls` left at its default.

| File field | Value read |
|---|---|
| `NULL` | SQL NULL |
| `"NULL"` | String of length 4 |
| `""` | String of length 0 |
| `0` | 0 when read as a number |

Double any quotation mark inside a quoted field. Compare [preserving empty values and converting them to NULL](/dbms/files/read/formats/csv/#empty-load).

## JSON / JSONL {#json--jsonl}

SQL NULL becomes JSON null. DECIMAL, DATETIME and binary values are JSON strings. Use distinct
aliases so that each key identifies one column.

## Missing values and precision for NPY, NPZ and HDF5 scalars {#scalar-null}

[mixed.csv](/dbms/files/export/getting-started/) · Column v contains NULL, so the writer
promotes it to float64. Use nan_as_null=true to recover NULL. This also treats genuine NaNs as
missing. For nullable strings, use Parquet.

| SQL type | Storage rules |
| --- | --- |
| Integers | Preserve bit width and signedness without NULLs. With NULLs, every valid value must be exactly representable as float64. |
| FLOAT, DOUBLE | Keep the width. A column containing both NaN and SQL NULL is rejected. |
| DATETIME | NumPy → `datetime64[ns]`, NaT / HDF5 → UTC epoch INT64 ns, `units`, `_FillValue` |
| VARCHAR, TEXT, DECIMAL | NumPy stores fixed-width Unicode and HDF5 stores variable-length UTF-8. DECIMAL uses fixed-point strings. NULL is rejected. |
| BINARY | NumPy requires equal lengths. HDF5 stores variable-length byte arrays. NULL is rejected. |

With NULL, `9007199254740993` fails the exact conversion test but `9007199254740994` passes. The
check covers earlier rows even if the last row contains the first NULL. Filter with WHERE v IS NOT
NULL only when dropping rows is acceptable.

[READ](/dbms/files/read/read-options/) · [Output format guides](/dbms/files/export/formats/)
· [Convert files with DFQ and DFE](/dbms/files/export/conversion/)

## Export and restore numeric arrays {#numeric-arrays}

In Machbase 9.0 Standard Edition, `COPY` can write numeric arrays such as sensor waveforms, and `READ`
can read them back. Each array occupies one column. A row can include multiple arrays and scalar
values such as an ID.

| Elements | Supported types |
|---|---|
| Signed integers | SHORT, INTEGER, LONG |
| Unsigned integers | USHORT, UINTEGER, ULONG |
| Floating point | FLOAT, DOUBLE |

`DECIMAL` arrays are unsupported. Scalar DECIMAL values follow the usual rules for each format.
[BINARY](#scalar-null) stores bytes.

**Choosing what to export**

Use `SELECT id, a` to preserve each row’s array. Use `SELECT id, a[0], a[1], a[2]` to export
individual measurements as separate columns.

<figure class="dbms-figure">
<figcaption>A NULL element, an empty array, and a NULL array</figcaption>
<div class="flow-frame">
<svg role="img" aria-label="The first row has three elements with NULL in the middle. The others have an empty array, a NULL array, and a two-element array." viewBox="0 0 760 246" xmlns="http://www.w3.org/2000/svg">
<title>Length and missing values in sensor arrays</title>
<text x="71" y="30" class="flow-label">ID</text>
<text x="201" y="30" class="flow-label">A[0]</text><text x="319" y="30" class="flow-label">A[1]</text><text x="437" y="30" class="flow-label">A[2]</text>
<text x="616" y="30" class="flow-label">ARRAY_LENGTH(A)</text>
<g fill="var(--tint)"><rect x="148" y="46" width="106" height="34" rx="7"/><rect x="384" y="46" width="106" height="34" rx="7"/><rect x="148" y="184" width="106" height="34" rx="7"/><rect x="266" y="184" width="106" height="34" rx="7"/></g>
<rect x="266" y="46" width="106" height="34" rx="7" fill="var(--sand)"/>
<rect x="148" y="92" width="342" height="34" rx="7" fill="var(--wash)" stroke="var(--line)"/>
<rect x="148" y="138" width="342" height="34" rx="7" fill="var(--sand)"/>
<rect x="384" y="184" width="106" height="34" rx="7" fill="var(--wash)" stroke="var(--line)" stroke-dasharray="4 4"/>
<text x="71" y="69">1</text><text x="71" y="115">2</text><text x="71" y="161">3</text><text x="71" y="207">4</text>
<text x="201" y="69">1</text><text x="319" y="69">NULL</text><text x="437" y="69">3</text>
<text x="319" y="115">[] · no elements</text><text x="319" y="161">NULL · no array</text>
<text x="201" y="207">1</text><text x="319" y="207">2</text><text x="437" y="207" class="flow-detail">Out of range</text>
<text x="616" y="69">3</text><text x="616" y="115">0</text><text x="616" y="161">NULL</text><text x="616" y="207">2</text>
</svg>
</div>
<div class="flow-compact">
<div><strong>ID 1 · length 3</strong><br>The NULL in [1, NULL, 3] occupies one position.</div>
<div><strong>ID 2 · length 0</strong><br>[] is an array with no elements.</div>
<div><strong>ID 3 · length NULL</strong><br>The array itself is NULL.</div>
<div><strong>ID 4 · length 2</strong><br>[1, 2] has no third position.</div>
</div>
<p>A single element cannot tell you the state of the array. Read the array and its length together to distinguish a NULL element from an absent position.</p>
</figure>

### Save sensor arrays to HDF5 {#sensor-example}

The 3 in `DOUBLE[3]` is the maximum number of elements per row. To prepare just the input table
for the [array format examples](/dbms/files/export/formats/#array-formats), run only CREATE
and the four INSERT statements below. If you ran `10-array-export.sql` already, the table has been
dropped and the files remain. Check them with `11-array-read.sql`.

Choose a writable `/srv/export` directory on the DB server, a new file name, and an unused table name.

```sql
CREATE LOG TABLE DOC_SENSOR (id INTEGER, a DOUBLE[3]);
INSERT INTO DOC_SENSOR VALUES (1, [1, NULL, 3]);
INSERT INTO DOC_SENSOR VALUES (2, []);
INSERT INTO DOC_SENSOR VALUES (3, NULL);
INSERT INTO DOC_SENSOR VALUES (4, [1, 2]);

COPY (SELECT id, a FROM DOC_SENSOR ORDER BY id)
TO FILE '/srv/export/sensor.h5' FORMAT HDF5;

SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.h5', 'format=hdf5',
    'group=/')
ORDER BY id;
```

| id | a | n |
|---:|---|---:|
| 1 | `[1,null,3]` | 3 |
| 2 | `[]` | 0 |
| 3 | `NULL` | NULL |
| 4 | `[1,2]` | 2 |

`ARRAY_LENGTH` counts actual positions in an array. The NULL element counts toward the first row’s
length of 3. An empty array has length 0, while a NULL array has NULL length. The last row holds
only two elements.

Keep the table to try [other formats](/dbms/files/export/formats/#array-formats). Drop it
when finished.

```sql
DROP TABLE DOC_SENSOR;
```

### Read selected elements from NPY and NPZ files {#numpy-fields}

To tell why the second axis has no reading, inspect the array and its length together. Look up
the new table `V2_AXES` and output paths in the [setup, export, read-back, and cleanup SQL](/assets/dbms/en/array-fields.sql).
The **input order and array lengths differ** from `DOC_SENSOR` above. Prepare a dedicated directory
where the server can write and read files. Make sure `axes.npy` and `axes.npz` do not exist. If
you also try combining files, use new names for `more.npy` and `more.npz` too.

```sql
CREATE LOG TABLE V2_AXES (id INTEGER, a DOUBLE[4]);
INSERT INTO V2_AXES VALUES (1, [1, NULL, 3, 4]);
INSERT INTO V2_AXES VALUES (2, NULL);
INSERT INTO V2_AXES VALUES (3, [5]);
INSERT INTO V2_AXES VALUES (4, []);
EXEC TABLE_FLUSH(V2_AXES);

COPY (SELECT id, a FROM V2_AXES ORDER BY id)
TO FILE '/srv/export/axes.npy' FORMAT NPY;
COPY (SELECT id, a FROM V2_AXES ORDER BY id)
TO FILE '/srv/export/axes.npz' FORMAT NPZ;
```

#### Check arrays and their lengths together {#check-arrays-and-their-lengths-together}

```sql
SELECT id, a, ARRAY_LENGTH(a) AS len, a[0], a[1], a[3]
FROM READ('/srv/export/axes.npy', 'format=npy')
ORDER BY id;
```

| ID | A | Length | A[0] | A[1] | A[3] |
|---:|---|---:|---:|---:|---:|
| 1 | `[1, NULL, 3, 4]` | 4 | 1 | NULL | 4 |
| 2 | NULL | NULL | NULL | NULL | NULL |
| 3 | `[5]` | 1 | 5 | NULL | NULL |
| 4 | `[]` | 0 | NULL | NULL | NULL |

`A[1]` is NULL in all four rows, for different reasons. In row 1, **the second position exists but its value is missing**.
Row 2 has a NULL array. Row 3 has length 1, so there is no second position. Row 4 contains an array
of length 0. Do not interpret padding bytes as zero readings.

#### Return only selected axes as columns {#return-only-selected-axes-as-columns}

In the NPY example below, `x`, `y`, and `w` represent elements 0, 1, and 3. Element 2 is omitted.

```sql
SELECT id, x, y, w
FROM READ('/srv/export/axes.npy', 'format=npy',
          'project.id=id', 'project.x=a[0]', 'project.y=a[1]', 'project.w=a[3]',
          'type.x=DOUBLE', 'type.y=DOUBLE', 'type.w=DOUBLE')
ORDER BY id;
```

The first row is `(1, 1, NULL, 4)` and the third is `(3, 5, NULL, NULL)`. To tell a NULL at an
existing position from a short array, use the first query to read the entire array.

#### Combine NPZ arrays as columns {#combine-npz-arrays-as-columns}

```sql
SELECT id, a, ARRAY_LENGTH(a) AS len, a[0], a[1], a[3]
FROM READ('/srv/export/axes.npz', 'format=npz', 'arrays_as_columns=true')
ORDER BY id;

SELECT COUNT(*) AS named_rows
FROM READ('/srv/export/axes.npz', 'format=npz',
          'arrays_as_columns=true', 'filename=true')
WHERE filename IS NOT NULL;
```

The first result matches the NPY table above. The final count of 4 is the **number of rows** with
a file name. There is only one file.

#### Include a second file with an extra column {#numpy-union}

New readings have an extra column `k` for the equipment zone. Read two NPY files together or two
NPZ files together. Use the default `union_by_name=true` and make sure the types and declared arrays
agree for shared columns. Both files declare `DOUBLE[4]`, but the actual array length may vary by row.

```sql
CREATE LOG TABLE V2_AXES_EXTRA (id INTEGER, k INTEGER, a DOUBLE[4]);
INSERT INTO V2_AXES_EXTRA VALUES (5, 20, [3]);
EXEC TABLE_FLUSH(V2_AXES_EXTRA);

COPY (SELECT id, k, a FROM V2_AXES_EXTRA)
TO FILE '/srv/export/more.npy' FORMAT NPY;
COPY (SELECT id, k, a FROM V2_AXES_EXTRA)
TO FILE '/srv/export/more.npz' FORMAT NPZ;

SELECT id, k, a
FROM READ('/srv/export/axes.npy', '/srv/export/more.npy', 'format=npy')
ORDER BY id;
SELECT id, k, a
FROM READ('/srv/export/axes.npz', '/srv/export/more.npz',
          'format=npz', 'arrays_as_columns=true')
ORDER BY id;
```

| ID | k | a |
|---:|---:|---|
| 1 | NULL | `[1, NULL, 3, 4]` |
| 2 | NULL | NULL |
| 3 | NULL | `[5]` |
| 4 | NULL | `[]` |
| 5 | 20 | `[3]` |

Both queries return the same rows. The first four rows have NULL for `k` because the first file
has no such column. Only ID 5 has a `k` value of 20. With `union_by_name=false`, different numbers
or orders of columns can cause an error. To compare several files, check `filename` alongside the
common key.

#### Clean up {#clean-up}

Drop only the tables created for the exercise. If you skipped the second file, skip the first DROP
as well. Use new output names on the next run.

```sql
DROP TABLE V2_AXES_EXTRA;
DROP TABLE V2_AXES;
```

### Export array elements as separate HDF5 columns {#hdf5-array}

To export the three axes separately, append a zero-based index to the array name as in `A[0]`.
Save `ID` too so each row remains identifiable. Choose an unused table name and a new writable
file path on the server.

```sql
CREATE LOG TABLE DOC_AXES (ID INTEGER, A DOUBLE[3]);
INSERT INTO DOC_AXES VALUES (1, [1,10,100]);
INSERT INTO DOC_AXES VALUES (2, [2,20,200]);
INSERT INTO DOC_AXES VALUES (3, [3,30,300]);

COPY (
    SELECT ID, A[0], A[1], A[2]
    FROM DOC_AXES
)
TO FILE '/tmp/doc_axes.h5' FORMAT HDF5;
```

The file contains `ID` and three DOUBLE columns. Without an alias, `A[0]` becomes the column name
itself. When reading it back, enclose the complete name in double quotes as in `"A[0]"`.

```sql
SELECT ID, "A[0]", "A[1]", "A[2]"
FROM READ('/tmp/doc_axes.h5', 'format=hdf5', 'group=/')
ORDER BY ID;

DROP TABLE DOC_AXES;
```

| ID | `A[0]` | `A[1]` | `A[2]` |
|---:|---:|---:|---:|
| 1 | 1 | 10 | 100 |
| 2 | 2 | 20 | 200 |
| 3 | 3 | 30 | 300 |

This method preserves the selected values. The file no longer contains the original array structure
or length. For example, `A[2]` returns NULL in a row with two elements. If array lengths vary,
check the positions before exporting.

## Preserve types in a file {#file90}

{{< dbms_since "v9.0.0" >}}

| SQL | CSV, TSV, JSON, JSONL | Parquet | NPY, NPZ | HDF5 |
|---|---|---|---|---|
| BOOLEAN | true / false | bool | bool | enum |
| DATE | YYYY-MM-DD | date32 | datetime64[D] | ISO |
| TIME | HH:mm:ss.fffffffff | time64[ns] | timedelta64[ns] | ISO |
| TIMESTAMP WITHOUT TIME ZONE | YYYY-MM-DD HH:mm:ss.fffffffff | ISO + metadata | Unicode | ISO + metadata |

On Standard Edition, export to Parquet and read it back. Choose an unused writable server path and
use it in both statements.

```sql
COPY (SELECT TRUE AS enabled, DATE '2024-02-29' AS work_day,
             TIME '09:30:00.123456789' AS starts_at,
             CAST('2024-02-29 09:30:00' AS TIMESTAMP WITHOUT TIME ZONE) AS booked)
TO FILE '/tmp/doc90_schedule.parquet' FORMAT PARQUET;
SELECT * FROM READ('file:///tmp/doc90_schedule.parquet');
```

The query returns `true`, `2024-02-29`, `09:30:00.123456789` and `2024-02-29 09:30:00.000000000`.
The scheduled TIMESTAMP has no offset. NumPy and HDF5 encode nullable BOOLEAN values as 0, 1 and NaN.
