---
type: dbms-v2
title: Export to NPZ
weight: 70
toc: true
original: /dbms/dfe/formats/npz/
description: Store each column in its own array and combine elements at the same position into one SQL row.
nextstep: files/read/formats/npz
---

{{< dbms_since "v9.0.0" >}}

NPZ stores each column as an NPY member in a single ZIP archive compressed with DEFLATE. It suits
NumPy code that accesses columns by name rather than by position.

| Prerequisites | Output file |
|---|---|
| Scalar readings · [Prepare `mixed.csv`](/dbms-v2/files/export/getting-started/#prepare-export) | `out.npz` |
| [Numeric arrays](#array-export) · [Create and populate `DOC_SENSOR`](/dbms-v2/files/export/types/#sensor-example) | `sensor.npz` |

If you ran [03-formats.sql](/assets/dbms-9.0/dfe/sql/03-formats.sql) for all formats, `out.npz`
already exists. Skip COPY and start with [reading the file back](#read-the-file-with-dfq).

## Export mixed.csv {#export-mixed-csv}

```sql
COPY (
    SELECT id, v FROM READ('/srv/export/mixed.csv',
              'format=csv', 'header=true', 'null_values=NULL',
              'type.id=LONG', 'type.v=LONG')
    ORDER BY id
)
TO FILE '/srv/export/out.npz'
FORMAT NPZ;
```

```text
id.npy   [1, 2, 3, 4]
v.npy    [10., NaN, 20., 0.]
```

With 0 rows, the arrays are empty.

## Read the file with DFQ {#read-the-file-with-dfq}

The second elements of `id.npy` and `v.npy` form one row. Use `arrays_as_columns=true` to combine
them and `nan_as_null=true` to restore missing numeric values.

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.npz',
              'format=npz', 'arrays_as_columns=true',
              'nan_as_null=true');
```

| rows_total | rows_valid | sum_v | avg_v |
|---:|---:|---:|---:|
| 4 | 3 | 30 | 10 |

Excluding the NULL, the mean of 10, 20, and 0 is 10. Compare it with the [source aggregate](/dbms-v2/files/export/getting-started/#check-mixed-csv).

The `v` column contains NULL, so this example stores it as `float64`. Set `nan_as_null=true` to
restore the NULL. This also treats real NaN readings as missing. Use [Parquet](/dbms-v2/files/export/formats/parquet/)
for strings containing NULL.

In a regular NPZ archive, `arrays_as_columns=true` combines equal-length one-dimensional scalar
arrays into columns. Combining it with `array=` raises an error. To read only id, run the following
SQL. Avoid path separators in aliases.

```sql
SELECT * FROM READ('/srv/export/out.npz', 'format=npz', 'array=id');
```

## Check with Python in /srv/export {#check-with-python-in-srv-export}

Select one column in Python with `arrays["v"]`. Compare it with the SQL example that combines members
into rows. [Install the verification packages](/dbms-v2/files/export/formats/#check-all-eight-files) and
run this code in the output directory.

```python
import numpy as np
with np.load('out.npz', allow_pickle=False) as arrays:
    values = arrays['v'].tolist()
print(values)
```

## Export and restore numeric arrays {#array-export}

In the [sensor exercise](/dbms-v2/files/export/types/#sensor-example), run only `CREATE LOG TABLE DOC_SENSOR`
and the four INSERT statements. For a single format, run COPY followed by SELECT below. If SQL
script 10 in the [full array exercise](/dbms-v2/files/export/#array-lab) already created the
file, run **only SELECT**.

```sql
COPY (SELECT id, a FROM DOC_SENSOR ORDER BY id)
TO FILE '/srv/export/sensor.npz' FORMAT NPZ;

SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.npz', 'format=npz',
    'arrays_as_columns=true')
ORDER BY id;
```

| id | a | n |
|---:|---|---:|
| 1 | `[1,null,3]` | 3 |
| 2 | `[]` | 0 |
| 3 | `NULL` | NULL |
| 4 | `[1,2]` | 2 |

Each array uses 4 members for values, offsets, validity bits, and a JSON schema. The limit is 4,096
members including scalars. For zero-based row i, the values are `values[offsets[i]:offsets[i+1]]`.
The bit at `i + offsets[i]` marks array validity. The following bits indicate which elements are valid.

READ automatically restores the element type and declared limit recorded by Machbase. See [reading selected elements](/dbms-v2/files/export/types/#numpy-fields)
to distinguish a NULL element from a position past the array’s length.

Run this in the directory containing the file.

```python
import numpy as np

with np.load("sensor.npz", allow_pickle=False) as data:
    print(data.files)
    print(data["__machbase_arrays0_v1_1_3_offsets"].tolist())
```

The auxiliary names depend on column order and upper bound in this example. See the
[full decoder](/assets/dbms-9.0/dfe/python/verify_arrays.py) for validity bits.

[NPZ input options](/dbms-v2/files/read/formats/npz/) · [Output format guides](/dbms-v2/files/export/formats/)
· [Data types and NULL handling](/dbms-v2/files/export/types/)
