---
type: dbms-v2
title: Export to NPY
weight: 60
toc: true
original: /dbms/dfe/formats/npy/
description: Save SQL rows as records in a structured NumPy array and convert NaN markers back to NULL.
nextstep: files/read/formats/npy
---

{{< dbms_since "v9.0.0" >}}

Choose NPY for NumPy code that reads one array at a time. Each SQL row becomes a record in a little-endian
structured array in C order. To store a separate array for each column, use [NPZ](/dbms-v2/files/export/formats/npz/).

| Prerequisites | Output file |
|---|---|
| Scalar readings · [Prepare `mixed.csv`](/dbms-v2/files/export/getting-started/#prepare-export) | `out.npy` |
| [Numeric arrays](#array-export) · [Create and populate `DOC_SENSOR`](/dbms-v2/files/export/types/#sensor-example) | `sensor.npy` |

If you ran [03-formats.sql](/assets/dbms-9.0/dfe/sql/03-formats.sql) for all formats, `out.npy`
already exists. Skip COPY and start with [reading the file back](#read-the-file-with-dfq).

## Export mixed.csv {#export-mixed-csv}

```sql
COPY (
    SELECT id, v FROM READ('/srv/export/mixed.csv',
              'format=csv', 'header=true', 'null_values=NULL',
              'type.id=LONG', 'type.v=LONG')
    ORDER BY id
)
TO FILE '/srv/export/out.npy'
FORMAT NPY;
```

```text
shape (4,)
(id, v): (1, 10.), (2, NaN), (3, 20.), (4, 0.)
```

With 0 rows, the array shape is (0,).

## Read the file with DFQ {#read-the-file-with-dfq}

The file’s `shape (4,)` represents four records. The second element of `v` is NaN. Convert it to
NULL before restoring the column to LONG.

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.npy',
              'format=npy', 'nan_as_null=true', 'type.v=LONG');
```

| rows_total | rows_valid | sum_v | avg_v |
|---:|---:|---:|---:|
| 4 | 3 | 30 | 10 |

Excluding the NULL, the mean of 10, 20, and 0 is 10. Compare it with the [source aggregate](/dbms-v2/files/export/getting-started/#check-mixed-csv).

The `v` column contains NULL, so this example stores it as `float64`. Set `nan_as_null=true` to
restore the NULL. This also treats real NaN readings as missing. Use [Parquet](/dbms-v2/files/export/formats/parquet/)
for strings containing NULL.

Read fields by name without pickle. Fixed-width Unicode reserves space for the longest value in
every row. Binary values must have equal lengths.

## Check with Python in /srv/export {#check-with-python-in-srv-export}

Select the field with `rows["v"]`. The second element is a floating-point NaN and the fourth is 0. [Install the verification packages](/dbms-v2/files/export/formats/#check-all-eight-files)
and run this code in the output directory.

```python
import numpy as np
rows = np.load('out.npy', allow_pickle=False)
values = rows['v'].tolist()
print(values)
```

## Export and restore numeric arrays {#array-export}

In the [sensor exercise](/dbms-v2/files/export/types/#sensor-example), run only `CREATE LOG TABLE DOC_SENSOR`
and the four INSERT statements. For a single format, run COPY followed by SELECT below. If SQL
script 10 in the [full array exercise](/dbms-v2/files/export/#array-lab) already created the
file, run **only SELECT**.

```sql
COPY (SELECT id, a FROM DOC_SENSOR ORDER BY id)
TO FILE '/srv/export/sensor.npy' FORMAT NPY;

SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.npy', 'format=npy')
ORDER BY id;
```

| id | a | n |
|---:|---|---:|
| 1 | `[1,null,3]` | 3 |
| 2 | `[]` | 0 |
| 3 | `NULL` | NULL |
| 4 | `[1,2]` | 2 |

The structured array pads rows to the longest array in the column. A length of -1 means NULL and
0 means an empty array. Read up to the actual length and use validity bits to restore NULL elements.
Each array needs 3 fields. The limit is 4,096 fields including scalars.

READ automatically restores the element type and declared limit recorded by Machbase. See [reading selected elements](/dbms-v2/files/export/types/#numpy-fields)
to distinguish a NULL element from a position past the array’s length.

Run this in the directory containing the file.

```python
import numpy as np

data = np.load("sensor.npy", allow_pickle=False)
print(data.dtype.names)
print(data["__machbase_arrays0_v1_1_3"].tolist())
```

The auxiliary names depend on column order and upper bound in this example. See the
[full decoder](/assets/dbms-9.0/dfe/python/verify_arrays.py) for validity bits.

[NPY input options](/dbms-v2/files/read/formats/npy/) · [Output format guides](/dbms-v2/files/export/formats/)
· [Data types and NULL handling](/dbms-v2/files/export/types/)
