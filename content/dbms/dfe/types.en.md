---
type: docs
title: '13.5 Data types and NULLs'
weight: 50
toc: true
aliases:
  - /dbms-9.0/dfe/types/
---

{{< dbms_since "v9.0.0" >}}

Choose Parquet to preserve nullable columns and DECIMAL precision. For text consumers, agree on
the NULL marker, time zone and binary encoding before exporting.

UTF-8 text uses LF line endings. DECIMAL uses fixed-point notation, DATETIME uses UTC ISO
timestamps with nine fractional digits, and binary values use lowercase hex. Invalid UTF-8 or
non-finite floats cause an error before publication.

## CSV / TSV

SQL NULL is unquoted. The strings `"NULL"` and `""` represent literal NULL and the empty string.
Double a quote inside a quoted field. Include header and null_values when reading this sample.

## JSON / JSONL

SQL NULL becomes JSON null. DECIMAL, DATETIME and binary values are JSON strings. Use distinct
aliases so that each key identifies one column.

## NPY, NPZ, HDF5

[mixed.csv](../getting-started/) · Column v contains NULL, so the writer promotes it to float64. Use nan_as_null=true to recover NULL. This also treats genuine NaNs as missing. For nullable strings, use Parquet.

| SQL type | Storage rules |
| --- | --- |
| Integers | Preserve width and sign without NULL. With NULL every non-null value must be exactly representable as float64. |
| FLOAT, DOUBLE | Keep the width. A column containing both NaN and SQL NULL is rejected. |
| DATETIME | NumPy → `datetime64[ns]`, NaT / HDF5 → UTC epoch INT64 ns, `units`, `_FillValue` |
| VARCHAR, TEXT, DECIMAL | Fixed-width Unicode in NumPy, variable UTF-8 in HDF5. DECIMAL uses fixed-point strings. NULL is rejected. |
| BINARY | Fixed length in NumPy, variable bytes in HDF5. NULL is rejected. |

With NULL, `9007199254740993` fails the exact conversion test but `9007199254740994` passes. The
check covers earlier rows even if the last row contains the first NULL. Filter with WHERE v IS NOT
NULL only when dropping rows is acceptable.

[READ](/dbms/dfq/read-options/) · [13.4 Output formats](../formats/) · [13.8 Converting files with DFQ and DFE](../conversion/)

### Export array elements as separate HDF5 columns {#hdf5-array}

[READ](../../dfq/read-options/#typed-numeric-array) can read numeric HDF5 arrays as SQL ARRAY values.
Exporting an entire `DOUBLE[3]` column directly to HDF5 with COPY raises `ERR-02849`.

To save each axis separately, use the array name followed by a zero-based index, such as `A[0]`.
Include `ID` to identify each row. Choose an unused table name and a new file path writable by the server.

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

The file contains `ID` and three DOUBLE columns. Without an alias, `A[0]` becomes the column name.
When reading the file, enclose the entire name in double quotes, as in `"A[0]"`.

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

This preserves the selected values. The file no longer carries the original array structure or length.
For a row with two elements, `A[2]` returns NULL. Check the positions to export if lengths vary by row.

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

The result is `true`, `2024-02-29`, `09:30:00.123456789` and `2024-02-29 09:30:00.000000000`. The
appointment has no offset. NumPy and HDF5 encode nullable booleans as 0, 1 and NaN.
