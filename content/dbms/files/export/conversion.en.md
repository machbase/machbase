---
type: dbms
title: Convert files with READ and COPY
weight: 80
toc: true
description: Select columns without creating a table, convert the file for analysis, and compare missing values and timestamp precision.
nextstep: files/export/types
aliases:
  - /dbms/dfe/conversion/
  - /dbms-9.0/dfe/conversion/
---

{{< dbms_since "v9.0.0" >}}

Start with `/srv/export/mixed.csv` on the server. Use `READ` to parse the input without creating
a table, then `COPY TO FILE` to save the selected columns to a new file. Each subsequent conversion
uses the output of the previous step.

{{< dbms-path "Convert scalar data" "mixed.csv" "mixed.parquet" "mixed.npz" "mixed.h5" "mixed.npy" >}}

All conversions may return 4 rows, yet the number of valid readings and their mean change if NULL
becomes 0. At each step, check for [4 rows, 3 valid values, a sum of 30, and a mean of 10](/dbms/files/export/getting-started/#check-mixed-csv).

[Getting started](/dbms/files/export/getting-started/) · [04-conversion.sql](/assets/dbms-9.0/dfe/sql/04-conversion.sql)

| DFQ → READ | DFE → COPY |
| --- | --- |
| CSV, TSV, JSON, JSONL, Parquet, NPY, NPZ, HDF5, MCAP, LeRobot | CSV, TSV, JSON, JSONL, Parquet, NPY, NPZ, HDF5 |

For MCAP and LeRobot, select supported scalar fields first. You can also [filter CSV input and save it as TSV](/dbms/files/export/local/).

## CSV → Parquet → JSON / JSONL {#csv--parquet--json--jsonl}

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

Both text files contain the same four records. Read one array from `mixed.json` and one object
per line from `mixed.jsonl`.

## Parquet → NPZ → HDF5 → NPY {#parquet--npz--hdf5--npy}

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

## S3 → CSV / CSV → S3 {#s3--csv--csv--s3}

[Write objects to S3](/dbms/files/export/s3/) · [06-s3.sql](/assets/dbms-9.0/dfe/sql/06-s3.sql)

The first statement reads `events.parquet` from S3 and saves the mean for each device to a local
CSV. If you completed the [S3 exercise](/dbms/files/export/s3/#write-and-verify), expect two rows
for A and B. The second statement saves all four rows of the local `mixed.csv` to S3. Use `source.s3.profile`
for the input profile and `target.s3.profile` for the output profile. Replace the bucket and profile
names with those for your environment.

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

## Date and time precision {#date-and-time-precision}

{{< dbms_since "v9.0.0" >}}

In Parquet, TIME uses time64[ns]. A TIMESTAMP without a time zone uses an ISO string with type
and precision metadata.

[File mappings](/dbms/files/export/types/#file90)

## Export and restore numeric arrays {#convert-array}

Create input files with `10-array-export.sql` in the [array lab](/dbms/files/export/#array-lab). All three results
have lengths 3, 0, NULL and 2 in ID order.

### CSV → Parquet {#csv--parquet}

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

### HDF5 → NPZ {#hdf5--npz}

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

### Parquet → CSV {#parquet--csv}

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
