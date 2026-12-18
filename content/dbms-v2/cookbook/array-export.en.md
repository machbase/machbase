---
type: dbms-v2
toc: true
title: Check waveform length after an HDF5 round trip
weight: 200
description: On a three-axis instrument, distinguish a missing value on one axis from a missing measurement.
nextstep: cookbook/manual-search
---

{{< dbms_since "v9.0.0" >}} Standard

## Inputs and prerequisites {#inputs-and-prerequisites}

Use a build with HDF5 support and an empty, writable practice directory. Check that neither `axis-v2.h5` nor the `EDGE_AXIS` table exists. Adjust the paths.

## Run the SQL {#run-the-sql}

[Download this query](/assets/dbms-v2/cookbook/array-export.sql)

```sql
CREATE LOG TABLE EDGE_AXIS (id INTEGER, a DOUBLE[3]);
INSERT INTO EDGE_AXIS VALUES (1, [1, NULL, 3]);
INSERT INTO EDGE_AXIS VALUES (2, []);
INSERT INTO EDGE_AXIS VALUES (3, NULL);
INSERT INTO EDGE_AXIS VALUES (4, [1, 2]);
COPY (SELECT id, a FROM EDGE_AXIS ORDER BY id)
TO FILE '/srv/export/axis-v2.h5' FORMAT HDF5;
SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/axis-v2.h5', 'format=hdf5', 'group=/')
ORDER BY id;
```

## Reading the result {#reading-the-result}

| ID | Restored array | Length |
|---:|---|---:|
| 1 | `[1, NULL, 3]` | 3 |
| 2 | `[]` | 0 |
| 3 | NULL | NULL |
| 4 | `[1, 2]` | 2 |

A NULL element still occupies one position in the array. The empty array with no readings and the NULL array itself also remain distinct when you read them back.

## Apply this to your data {#apply-this-to-your-data}

To export each element as a separate column, use `SELECT id, a[0], a[1], a[2]`. Store the actual element count separately if you will need to reconstruct it.

[Array rules by format](/dbms-v2/files/export/types/#numeric-arrays)

After finishing all recipes that share this data, [remove the array table](/assets/dbms-v2/cookbook/array-cleanup.sql).

The cleanup script drops only `EDGE_AXIS`. The output file remains. When you repeat the exercise, use a new file name and update both the `COPY` and `READ` paths.
