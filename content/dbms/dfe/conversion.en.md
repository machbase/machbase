---
type: docs
title: '13.8 Converting files with DFQ and DFE'
weight: 80
toc: true
aliases:
  - /dbms-9.0/dfe/conversion/
---

{{< dbms_since "v9.0.0" >}}

Start with `mixed.csv` from 13.1. DFQ reads each input and COPY writes the selected columns to a
new file. The steps below run in order without creating a table.

[13.1 Getting started](../getting-started/) · [04-conversion.sql](/assets/dbms-9.0/dfe/sql/04-conversion.sql)

| DFQ → READ | DFE → COPY |
| --- | --- |
| CSV, TSV, JSON, JSONL, Parquet, NPY, NPZ, HDF5, MCAP, LeRobot | CSV, TSV, JSON, JSONL, Parquet, NPY, NPZ, HDF5 |

For MCAP and LeRobot, project supported scalar fields first. To filter CSV into TSV, see [13.3 Local files and file URIs](../local/)

## CSV → Parquet → JSON / JSONL

```sql
COPY (
    SELECT id, v FROM READ('/srv/export/mixed.csv',
              'format=csv', 'header=true', 'null_values=NULL',
              'type.id=LONG', 'type.v=LONG')
    ORDER BY id
)
TO FILE '/srv/export/mixed.parquet'
FORMAT PARQUET;

COPY (
    SELECT id, v FROM READ('/srv/export/mixed.parquet',
                  'format=parquet')
    ORDER BY id
)
TO FILE '/srv/export/mixed.json'
FORMAT JSON;

COPY (
    SELECT id, v FROM READ('/srv/export/mixed.parquet',
                  'format=parquet')
    ORDER BY id
)
TO FILE '/srv/export/mixed.jsonl'
FORMAT JSONL;
```

## Parquet → NPZ → HDF5 → NPY

```sql
COPY (
    SELECT id, v FROM READ('/srv/export/mixed.parquet',
                  'format=parquet')
    ORDER BY id
)
TO FILE '/srv/export/mixed.npz'
FORMAT NPZ;

COPY (
    SELECT id, v FROM READ('/srv/export/mixed.npz',
                  'format=npz', 'arrays_as_columns=true',
                  'nan_as_null=true')
    ORDER BY id
)
TO FILE '/srv/export/mixed.h5'
FORMAT HDF5;

COPY (
    SELECT id, v FROM READ('/srv/export/mixed.h5',
                  'format=hdf5', 'group=/', 'nan_as_null=true',
                  'fill_value_as_null=true')
    ORDER BY id
)
TO FILE '/srv/export/mixed.npy'
FORMAT NPY;

SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/mixed.npy',
              'format=npy', 'nan_as_null=true', 'type.v=LONG');
```

The final result must be 4, 3, 30, 10. `arrays_as_columns` joins NPZ members by position. Convert
NaN to NULL before restoring v to LONG.

## S3 → CSV / CSV → S3

[13.6 Saving objects to S3](../s3/) · [06-s3.sql](/assets/dbms-9.0/dfe/sql/06-s3.sql)

```sql
COPY (
    SELECT device_id, AVG(reading) AS avg_v
    FROM READ('s3://sensor-archive/daily/events.parquet',
              'format=parquet', 'source.s3.profile=archive-writer')
    GROUP BY device_id ORDER BY device_id
)
TO FILE '/srv/export/remote-summary.csv'
FORMAT CSV;

COPY (
    SELECT id, v FROM READ('/srv/export/mixed.csv',
              'format=csv', 'header=true', 'null_values=NULL',
              'type.id=LONG', 'type.v=LONG')
    ORDER BY id
)
TO FILE 's3://sensor-archive/daily/mixed.parquet'
FORMAT PARQUET
WITH ('target.s3.profile=archive-writer');
```

## Date and time precision

{{< dbms_since "v9.0.0" >}}

In Parquet, TIME uses time64[ns] and a local timestamp uses an ISO string with type and precision
metadata.

[File mappings](../types/#file90)

## Export and restore numeric arrays {#convert-array}

Create input files with `10-array-export.sql` in the [array lab](../#array-lab). All three results
have lengths 3, 0, NULL and 2 in ID order.

### CSV → Parquet

```sql
COPY (
    SELECT id, a FROM READ('/srv/export/sensor.csv', 'format=csv',
        'header=true', 'null_values=NULL',
        'project.id=id', 'project.a=a',
        'type.a=DOUBLE[3]')
    ORDER BY id
)
TO FILE '/srv/export/from_csv.parquet' FORMAT PARQUET;

SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/from_csv.parquet', 'format=parquet')
ORDER BY id;
```

### HDF5 → NPZ

```sql
COPY (
    SELECT id, a FROM READ('/srv/export/sensor.h5', 'format=hdf5',
        'group=/')
    ORDER BY id
)
TO FILE '/srv/export/from_hdf5.npz' FORMAT NPZ;

SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/from_hdf5.npz', 'format=npz',
    'arrays_as_columns=true')
ORDER BY id;
```

```python
from verify_arrays import numpy_rows
from pathlib import Path

print(list(numpy_rows(Path("/srv/export/from_hdf5.npz"))))
```

Run the Python snippet in the directory containing
[verify_arrays.py](/assets/dbms-9.0/dfe/python/verify_arrays.py).

### Parquet → CSV

```sql
COPY (
    SELECT id, a FROM READ('/srv/export/sensor.parquet', 'format=parquet')
    ORDER BY id
)
TO FILE '/srv/export/from_parquet.csv' FORMAT CSV;

SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/from_parquet.csv', 'format=csv',
    'header=true', 'null_values=NULL',
    'project.id=id', 'project.a=a',
    'type.a=DOUBLE[3]')
ORDER BY id;
```
