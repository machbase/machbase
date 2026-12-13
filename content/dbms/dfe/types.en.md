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
