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

### Export numeric arrays to HDF5 {#hdf5-array}

[READ](../../dfq/read-options/#typed-numeric-array) can map numeric HDF5 arrays to SQL ARRAY. Exporting a numeric ARRAY column such as `DOUBLE[3]` directly to HDF5 with COPY raises `ERR-02849`. The BINARY mapping in the table applies to byte data.

For three axes in a consistent order, split the values by zero-based position with `ARRAY_AT`.
Choose an unused table name and a new file path writable by the server.

```sql
CREATE LOG TABLE DOC_AXES (id INTEGER, a DOUBLE[3]);
INSERT INTO DOC_AXES VALUES (1, [1,10,100]);
INSERT INTO DOC_AXES VALUES (2, [2,20,200]);
INSERT INTO DOC_AXES VALUES (3, [3,30,300]);
COPY (SELECT ARRAY_AT(a,0) AS a0, ARRAY_AT(a,1) AS a1,
             ARRAY_AT(a,2) AS a2 FROM DOC_AXES)
TO FILE '/tmp/doc_axes.h5' FORMAT HDF5;
SELECT a0, a1, a2 FROM READ('/tmp/doc_axes.h5', 'format=hdf5', 'group=/')
ORDER BY a0;
DROP TABLE DOC_AXES;
```

| a0 | a1 | a2 |
|---:|---:|---:|
| 1 | 10 | 100 |
| 2 | 20 | 200 |
| 3 | 30 | 300 |

Reading the file returns three DOUBLE columns. Check the lengths first if they vary by row.
Selecting three positions leaves later elements out of the file.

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
