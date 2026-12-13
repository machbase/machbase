---
type: docs
title: '13.4.7 NPZ'
weight: 70
toc: true
aliases:
  - /dbms-8.9/dfe/formats/npz/
---

{{< dbms_since "v8.9.0" >}}

One NPY member per column in a DEFLATE-compressed ZIP archive.

[13.1 Getting started](/dbms/dfe/getting-started/) · [03-formats.sql](/assets/dbms-8.9/dfe/sql/03-formats.sql)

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

Use `arrays_as_columns=true` only for equal-length 1-D scalar arrays. Do not combine it with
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

[DFQ NPZ](/dbms/dfq/formats/npz/) · [13.4 Output formats](/dbms/dfe/formats/) · [13.5 Data types and NULLs](/dbms/dfe/types/)
