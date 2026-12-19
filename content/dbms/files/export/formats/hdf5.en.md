---
type: dbms
title: Export to HDF5
weight: 80
toc: true
description: Store each column as an HDF5 dataset and read back the entire group or a single dataset.
nextstep: files/read/formats/hdf5
aliases:
  - /dbms/dfe/formats/hdf5/
  - /dbms-9.0/dfe/formats/hdf5/
---

{{< dbms_since "v9.0.0" >}}

Use HDF5 when you want to access each measurement column by name. `COPY` creates datasets under
the root group with a shared row dimension and stores them in uncompressed chunks.

| Prerequisites | Output file |
|---|---|
| Scalar readings · [Prepare `mixed.csv`](/dbms/files/export/getting-started/#prepare-export) | `out.h5` |
| [Numeric arrays](#array-export) · [Create and populate `DOC_SENSOR`](/dbms/files/export/types/#sensor-example) | `sensor.h5` |

If you ran [03-formats.sql](/assets/dbms-9.0/dfe/sql/03-formats.sql) for all formats, `out.h5`
already exists. Skip COPY and start with [reading the file back](#read-the-file-with-dfq).

## Export mixed.csv {#export-mixed-csv}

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

With 0 rows, the file contains empty datasets.

## Read the file with DFQ {#read-the-file-with-dfq}

`/row_0` represents the row dimension. Set `group=/` to inspect the complete result or `dataset=/v`
to read only the measurement column.

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.h5',
              'format=hdf5', 'group=/', 'nan_as_null=true',
              'fill_value_as_null=true');
```

| rows_total | rows_valid | sum_v | avg_v |
|---:|---:|---:|---:|
| 4 | 3 | 30 | 10 |

Excluding the NULL, the mean of 10, 20, and 0 is 10. Compare it with the [source aggregate](/dbms/files/export/getting-started/#check-mixed-csv).

The `v` column contains NULL, so this example stores it as `float64`. Set `nan_as_null=true` to
restore the NULL. This also treats real NaN readings as missing. Use [Parquet](/dbms/files/export/formats/parquet/)
for strings containing NULL.

This requires HDF5 support. Group reads order columns by dataset name, so list the columns in SELECT
in the order you need. To read only v, use `dataset=/v` in place of `group=/`. Do not put slashes in names.

```sql
SELECT COUNT(v) FROM READ('/srv/export/out.h5', 'format=hdf5',
    'dataset=/v', 'names=v', 'nan_as_null=true');
```

## Check with Python in /srv/export {#check-with-python-in-srv-export}

With h5py, select only dataset `v` at the file root. Check that stored NaNs occur at the same positions
as source NULLs. [Install the verification packages](/dbms/files/export/formats/#check-all-eight-files)
and run this code in the output directory.

```python
import h5py
with h5py.File('out.h5', 'r') as h5:
    values = h5['v'][:].tolist()
print(values)
```

## Export and restore numeric arrays {#array-export}

In the [sensor exercise](/dbms/files/export/types/#sensor-example), run only `CREATE LOG TABLE DOC_SENSOR`
and the four INSERT statements. For a single format, run COPY followed by SELECT below. If SQL
script 10 in the [full array exercise](/dbms/files/export/#array-lab) already created the
file, run **only SELECT**.

```sql
COPY (SELECT id, a FROM DOC_SENSOR ORDER BY id)
TO FILE '/srv/export/sensor.h5' FORMAT HDF5;

SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.h5', 'format=hdf5',
    'group=/')
ORDER BY id;
```

| id | a | n |
|---:|---|---:|
| 1 | `[1,null,3]` | 3 |
| 2 | `[]` | 0 |
| 3 | `NULL` | NULL |
| 4 | `[1,2]` | 2 |

Each column becomes a one-dimensional dataset. HDF5 uses ARRAY if at least one array is non-NULL
and all non-NULL arrays have the same positive length. It uses VLEN for varying lengths, empty
arrays, all-NULL columns, and results with 0 rows.

When `machbase.validity` is `all`, every value is valid. Otherwise read the mask referenced by
the attribute. The first byte for each row marks the array’s validity. Subsequent bytes use 1 bit
per element starting at the least significant bit. A 1 marks a valid value.

READ restores the element type and upper bound recorded by Machbase.

Run this in the directory containing the file.

```python
import h5py
import numpy as np

with h5py.File("sensor.h5") as f:
    a = f["a"]
    path = a.attrs["machbase.validity"]
    for i, values in enumerate(a):
        result = values.tolist()
        if path != b"all":
            mask = f[path][i]
            bits = np.unpackbits(mask[1:], bitorder="little")
            result = [x if b else None for x, b in zip(result, bits)] if mask[0] else None
        print(f["id"][i], result)
```

[HDF5 input options](/dbms/files/read/formats/hdf5/) · [Output format guides](/dbms/files/export/formats/)
· [Data types and NULL handling](/dbms/files/export/types/)
