---
type: docs
title: '13.4.3 JSON'
weight: 30
toc: true
aliases:
  - /dbms-9.0/dfe/formats/json/
---

{{< dbms_since "v9.0.0" >}}

One array of objects for a JSON document reader.

[13.1 Getting started](/dbms/dfe/getting-started/) · [03-formats.sql](/assets/dbms-9.0/dfe/sql/03-formats.sql)

## Export mixed.csv

```sql
COPY (
    SELECT id, v FROM READ('/srv/export/mixed.csv',
              'format=csv', 'header=true', 'null_values=NULL',
              'type.id=LONG', 'type.v=LONG')
    ORDER BY id
)
TO FILE '/srv/export/out.json'
FORMAT JSON;
```

```json
[{"id":1,"v":10},{"id":2,"v":null},{"id":3,"v":20},{"id":4,"v":0}]
```

Zero rows → `[]` + LF

## Read the file with DFQ

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.json',
              'format=json', 'type.id=LONG', 'type.v=LONG');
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
with open('out.json', encoding='utf-8') as stream:
    rows = json.load(stream)
values = [row['v'] for row in rows]
print(values)
```

[DFQ JSON](/dbms/dfq/formats/json/) · [13.4 Output formats](/dbms/dfe/formats/) · [13.5 Data types and NULLs](/dbms/dfe/types/)
