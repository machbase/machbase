---
type: docs
title: '13.4.6 NPY'
weight: 60
toc: true
aliases:
  - /dbms-9.0/dfe/formats/npy/
---

{{< dbms_since "v9.0.0" >}}

One little-endian structured array in C order, one record per row.

[13.1 Getting started](/dbms/dfe/getting-started/) · [03-formats.sql](/assets/dbms-9.0/dfe/sql/03-formats.sql)

## Export mixed.csv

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

Zero rows → shape (0,)

## Read the file with DFQ

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.npy',
              'format=npy', 'nan_as_null=true', 'type.v=LONG');
```

Expected result → `4, 3, 30, 10`

Column v contains NULL, so the writer promotes it to float64. Use `nan_as_null=true` to recover
NULL. This also treats genuine NaNs as missing. For nullable strings, use Parquet.

Read fields by name without pickle. Fixed-width Unicode reserves space for the longest value in
every row. Binary values must have equal lengths.

## Check with Python in /srv/export

```python
import numpy as np
rows = np.load('out.npy', allow_pickle=False)
values = rows['v'].tolist()
print(values)
```

## Export and restore numeric arrays {#array-export}

Use the `DOC_SENSOR` table from the [sensor example](../../types/#sensor-example). Choose a new file
path.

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

The structured array pads each row to the longest length. Length -1 means NULL, 0 means empty. Read
only the actual elements and apply the validity bits. Each array takes three fields. The file limit
is 4,096 fields including scalars.

READ restores the element type and upper bound recorded by Machbase.

Run this in the directory containing the file.

```python
import numpy as np

data = np.load("sensor.npy", allow_pickle=False)
print(data.dtype.names)
print(data["__machbase_arrays0_v1_1_3"].tolist())
```

The auxiliary names depend on column order and upper bound in this example. See the
[full decoder](/assets/dbms-9.0/dfe/python/verify_arrays.py) for validity bits.

[DFQ NPY](/dbms/dfq/formats/npy/) · [13.4 Output formats](/dbms/dfe/formats/) · [13.5 Data types and NULLs](/dbms/dfe/types/)
