---
type: docs
title: '13.4.5 PARQUET'
weight: 50
toc: true
aliases:
  - /dbms-8.9/dfe/formats/parquet/
---

{{< dbms_since "v8.9.0" >}}

Typed columns with Zstd compression for analytics.

[13.1 Getting started](/dbms/dfe/getting-started/) · [03-formats.sql](/assets/dbms-8.9/dfe/sql/03-formats.sql)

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

[DFQ PARQUET](/dbms/dfq/formats/parquet/) · [13.4 Output formats](/dbms/dfe/formats/) · [13.5 Data types and NULLs](/dbms/dfe/types/)
