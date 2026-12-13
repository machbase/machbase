---
type: docs
title: '13.4.8 HDF5'
weight: 80
toc: true
aliases:
  - /dbms-8.9/dfe/formats/hdf5/
---

{{< dbms_since "v8.9.0" >}}

Uncompressed, chunked datasets in the root group with a shared row dimension.

[13.1 Getting started](/dbms/dfe/getting-started/) · [03-formats.sql](/assets/dbms-8.9/dfe/sql/03-formats.sql)

## Export mixed.csv

```sql
COPY (
    SELECT id, v FROM READ('/srv/export/mixed.csv',
              'format=csv', 'header=true', 'null_values=NULL',
              'type.id=LONG', 'type.v=LONG')
    ORDER BY id
)
TO FILE '/srv/export/out.h5'
FORMAT HDF5;
```

```text
/row_0    (dimension scale)
/id       [1, 2, 3, 4]
/v        [10., NaN, 20., 0.]
```

Zero rows → Empty datasets

## Read the file with DFQ

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.h5',
              'format=hdf5', 'group=/', 'nan_as_null=true',
              'fill_value_as_null=true');
```

Expected result → `4, 3, 30, 10`

Column v contains NULL, so the writer promotes it to float64. Use `nan_as_null=true` to recover
NULL. This also treats genuine NaNs as missing. For nullable strings, use Parquet.

HDF5 support is required. A group read orders columns by dataset name. List the columns explicitly
to set their order. To select only v, use `dataset=/v` instead of `group=/`. Avoid slashes in
names.

```sql
SELECT COUNT(v) FROM READ('/srv/export/out.h5', 'format=hdf5',
    'dataset=/v', 'names=v', 'nan_as_null=true');
```

## Check with Python in /srv/export

```python
import h5py
with h5py.File('out.h5', 'r') as h5:
    values = h5['v'][:].tolist()
print(values)
```

[DFQ HDF5](/dbms/dfq/formats/hdf5/) · [13.4 Output formats](/dbms/dfe/formats/) · [13.5 Data types and NULLs](/dbms/dfe/types/)
