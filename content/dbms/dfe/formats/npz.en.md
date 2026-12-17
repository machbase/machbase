---
type: docs
title: '13.4.7 NPZ'
weight: 70
toc: true
aliases:
  - /dbms-9.0/dfe/formats/npz/
---

{{< dbms_since "v9.0.0" >}}

One NPY member per column in a DEFLATE-compressed ZIP archive.

[13.1 Getting started](/dbms/dfe/getting-started/) · [03-formats.sql](/assets/dbms-9.0/dfe/sql/03-formats.sql)

## Export mixed.csv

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

Zero rows → Empty arrays

## Read the file with DFQ

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.npz',
              'format=npz', 'arrays_as_columns=true',
              'nan_as_null=true');
```

Expected result → `4, 3, 30, 10`

Column v contains NULL, so the writer promotes it to float64. Use `nan_as_null=true` to recover
NULL. This also treats genuine NaNs as missing. For nullable strings, use Parquet.

For a conventional NPZ file, `arrays_as_columns=true` combines equal-length 1-D scalar arrays as
columns. Do not combine it with
`array=`. To read only id, run the following query. Avoid path separators in aliases.

```sql
SELECT * FROM READ('/srv/export/out.npz', 'format=npz', 'array=id');
```

## Check with Python in /srv/export

```python
import numpy as np
with np.load('out.npz', allow_pickle=False) as arrays:
    values = arrays['v'].tolist()
print(values)
```

## Export and restore numeric arrays {#array-export}

Use the `DOC_SENSOR` table from the [sensor example](../../types/#sensor-example). Choose a new file
path.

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

Keep all four members per array together (values, offsets, validity bits and JSON schema). The file
limit is 4,096 members including scalars. Zero-based row i holds `values[offsets[i]:offsets[i+1]]`.
Bit `i + offsets[i]` marks array validity, followed by one bit per element.

READ restores the element type and upper bound recorded by Machbase.

Run this in the directory containing the file.

```python
import numpy as np

with np.load("sensor.npz", allow_pickle=False) as data:
    print(data.files)
    print(data["__machbase_arrays0_v1_1_3_offsets"].tolist())
```

The auxiliary names depend on column order and upper bound in this example. See the
[full decoder](/assets/dbms-9.0/dfe/python/verify_arrays.py) for validity bits.

[DFQ NPZ](/dbms/dfq/formats/npz/) · [13.4 Output formats](/dbms/dfe/formats/) · [13.5 Data types and NULLs](/dbms/dfe/types/)
