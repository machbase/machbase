---
type: docs
title: '13.4.6 NPY'
weight: 60
toc: true
aliases:
  - /dbms-8.9/dfe/formats/npy/
---

{{< dbms_since "v8.9.0" >}}

One little-endian structured array in C order, one record per row.

[13.1 Getting started](/dbms/dfe/getting-started/) · [03-formats.sql](/assets/dbms-8.9/dfe/sql/03-formats.sql)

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

[DFQ NPY](/dbms/dfq/formats/npy/) · [13.4 Output formats](/dbms/dfe/formats/) · [13.5 Data types and NULLs](/dbms/dfe/types/)
