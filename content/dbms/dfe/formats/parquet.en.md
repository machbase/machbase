---
type: docs
title: '13.4.5 PARQUET'
weight: 50
toc: true
aliases:
  - /dbms-9.0/dfe/formats/parquet/
---

{{< dbms_since "v9.0.0" >}}

Typed columns with Zstd compression for analytics.

[13.1 Getting started](/dbms/dfe/getting-started/) · [03-formats.sql](/assets/dbms-9.0/dfe/sql/03-formats.sql)

## Export mixed.csv

```sql
COPY (
    SELECT id, v FROM READ('/srv/export/mixed.csv',
              'format=csv', 'header=true', 'null_values=NULL',
              'type.id=LONG', 'type.v=LONG')
    ORDER BY id
)
TO FILE '/srv/export/out.parquet'
FORMAT PARQUET;
```

```text
id: int64    [1, 2, 3, 4]
v: int64     [10, null, 20, 0]
```

Zero rows → Schema only

## Read the file with DFQ

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.parquet',
              'format=parquet');
```

Expected result → `4, 3, 30, 10`

Arrow is required. Parquet preserves SQL NULL, DECIMAL precision and scale, and UTC nanosecond
timestamps. For unsupported expressions, cast to a supported scalar type before export.

## Check with Python in /srv/export

```python
import pyarrow.parquet as pq
table = pq.read_table('out.parquet')
values = table['v'].to_pylist()
print(values)
```

## Export and restore numeric arrays {#array-export}

Use the `DOC_SENSOR` table from the [sensor example](../../types/#sensor-example). Choose a new file
path.

```sql
COPY (SELECT id, a FROM DOC_SENSOR ORDER BY id)
TO FILE '/srv/export/sensor.parquet' FORMAT PARQUET;

SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.parquet', 'format=parquet')
ORDER BY id;
```

| id | a | n |
|---:|---|---:|
| 1 | `[1,null,3]` | 3 |
| 2 | `[]` | 0 |
| 3 | `NULL` | NULL |
| 4 | `[1,2]` | 2 |

Parquet LIST tracks validity separately for rows and elements. Use PyArrow `to_pylist()` to
distinguish empty lists and both kinds of NULL. The field metadata `machbase.cardinality` holds the
declared upper bound.

READ restores the element type and upper bound recorded by Machbase.

Run this in the directory containing the file.

```python
import pyarrow.parquet as pq

table = pq.read_table("sensor.parquet")
print(table.schema.field("a").metadata[b"machbase.cardinality"])
print(table["a"].to_pylist())
```

[DFQ PARQUET](/dbms/dfq/formats/parquet/) · [13.4 Output formats](/dbms/dfe/formats/) · [13.5 Data types and NULLs](/dbms/dfe/types/)
