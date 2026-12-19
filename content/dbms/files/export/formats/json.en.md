---
type: dbms
title: Export to JSON
weight: 30
toc: true
description: Write multiple SELECT rows as one JSON array and read it from another application.
nextstep: files/read/formats/json
aliases:
  - /dbms/dfe/formats/json/
  - /dbms-9.0/dfe/formats/json/
---

{{< dbms_since "v9.0.0" >}}

Use JSON to send one document or process an entire list in one request. Each row becomes an object
in the array. For line-by-line processing, use [JSONL](/dbms/files/export/formats/jsonl/).

| Prerequisites | Output file |
|---|---|
| Scalar readings · [Prepare `mixed.csv`](/dbms/files/export/getting-started/#prepare-export) | `out.json` |
| [Numeric arrays](#array-export) · [Create and populate `DOC_SENSOR`](/dbms/files/export/types/#sensor-example) | `sensor.json` |

If you ran [03-formats.sql](/assets/dbms-9.0/dfe/sql/03-formats.sql) for all formats, `out.json`
already exists. Skip COPY and start with [reading the file back](#read-the-file-with-dfq).

## Export mixed.csv {#export-mixed-csv}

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

With 0 rows, the file contains `[]` followed by LF.

## Read the file with DFQ {#read-the-file-with-dfq}

The second object contains `"v":null` and the last contains `"v":0`. This preserves the distinction
between zero and NULL.

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.json',
              'format=json', 'type.id=LONG', 'type.v=LONG');
```

| rows_total | rows_valid | sum_v | avg_v |
|---:|---:|---:|---:|
| 4 | 3 | 30 | 10 |

Excluding the NULL, the mean of 10, 20, and 0 is 10. Compare it with the [source aggregate](/dbms/files/export/getting-started/#check-mixed-csv).

SQL NULL becomes JSON null. DECIMAL, DATETIME and binary values are JSON strings. Use distinct
aliases so that each key identifies one column.

Output is UTF-8 text with LF line endings. DECIMAL uses fixed-point notation, DATETIME uses UTC
ISO timestamps with 9 fractional digits, and binary values use lowercase hexadecimal. Invalid UTF-8
and nonfinite floating-point numbers raise errors before the file is saved.

## Check with Python in /srv/export {#check-with-python-in-srv-export}

Read the entire file at once with `json.load`. Python converts the second value to `None`. [Install the verification packages](/dbms/files/export/formats/#check-all-eight-files)
and run this code in the output directory.

```python
import json
with open('out.json', encoding='utf-8') as stream:
    rows = json.load(stream)
values = [row['v'] for row in rows]
print(values)
```

## Export and restore numeric arrays {#array-export}

In the [sensor exercise](/dbms/files/export/types/#sensor-example), run only `CREATE LOG TABLE DOC_SENSOR`
and the four INSERT statements. For a single format, run COPY followed by SELECT below. If SQL
script 10 in the [full array exercise](/dbms/files/export/#array-lab) already created the
file, run **only SELECT**.

```sql
COPY (SELECT id, a FROM DOC_SENSOR ORDER BY id)
TO FILE '/srv/export/sensor.json' FORMAT JSON;

SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.json', 'format=json',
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

The object field `a` holds a numeric array. `null` means the entire array is NULL. In `[1,null,3]`,
only the second element is NULL.

Match the case of the exported field. Select it with `project.a=a` and supply the original element
type and upper bound with `type.a=DOUBLE[3]`.

The resulting file contains these records.

```text
[{"id":1,"a":[1,null,3]},{"id":2,"a":[]},{"id":3,"a":null},{"id":4,"a":[1,2]}]
```

[JSON input options](/dbms/files/read/formats/json/) · [Output format guides](/dbms/files/export/formats/)
· [Data types and NULL handling](/dbms/files/export/types/)
