---
type: docs
title: '13.4.4 JSONL'
weight: 40
toc: true
aliases:
  - /dbms-9.0/dfe/formats/jsonl/
---

{{< dbms_since "v9.0.0" >}}

One object per line for incremental processing.

[13.1 Getting started](/dbms/dfe/getting-started/) · [03-formats.sql](/assets/dbms-9.0/dfe/sql/03-formats.sql)

## Export mixed.csv

```sql
COPY (
    SELECT id, v FROM READ('/srv/export/mixed.csv',
              'format=csv', 'header=true', 'null_values=NULL',
              'type.id=LONG', 'type.v=LONG')
    ORDER BY id
)
TO FILE '/srv/export/out.jsonl'
FORMAT JSONL;
```

```text
{"id":1,"v":10}
{"id":2,"v":null}
{"id":3,"v":20}
{"id":4,"v":0}
```

Zero rows → 0 bytes

## Read the file with DFQ

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.jsonl',
              'format=jsonl', 'type.id=LONG', 'type.v=LONG');
```

Expected result → `4, 3, 30, 10`

SQL NULL becomes JSON null. DECIMAL, DATETIME and binary values are JSON strings. Use distinct
aliases so that each key identifies one column.

UTF-8 text uses LF line endings. DECIMAL uses fixed-point notation, DATETIME uses UTC ISO
timestamps with nine fractional digits, and binary values use lowercase hex. Invalid UTF-8 or
non-finite floats cause an error before publication.

## Check with Python in /srv/export

```python
import json
with open('out.jsonl', encoding='utf-8') as stream:
    rows = [json.loads(line) for line in stream]
values = [row['v'] for row in rows]
print(values)
```

## Export and restore numeric arrays {#array-export}

Use the `DOC_SENSOR` table from the [sensor example](../../types/#sensor-example). Choose a new file
path.

```sql
COPY (SELECT id, a FROM DOC_SENSOR ORDER BY id)
TO FILE '/srv/export/sensor.jsonl' FORMAT JSONL;

SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.jsonl', 'format=jsonl',
    'project.id=id', 'project.a=a',
    'type.a=DOUBLE[3]')
ORDER BY id;
```

| id | a | n |
|---:|---|---:|
| 1 | `[1,null,3]` | 3 |
| 2 | `[]` | 0 |
| 3 | `NULL` | NULL |
| 4 | `[1,2]` | 2 |

Field `a` holds a numeric array. A value of `null` marks a NULL array. In `[1,null,3]` only the
second element is NULL.

Match the case of the exported field. Select it with `project.a=a` and supply the original element
type and upper bound with `type.a=DOUBLE[3]`.

The resulting file contains these records.

```text
{"id":1,"a":[1,null,3]}
{"id":2,"a":[]}
{"id":3,"a":null}
{"id":4,"a":[1,2]}
```

[DFQ JSONL](/dbms/dfq/formats/jsonl/) · [13.4 Output formats](/dbms/dfe/formats/) · [13.5 Data types and NULLs](/dbms/dfe/types/)
