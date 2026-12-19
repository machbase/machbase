---
type: dbms
title: Export to Parquet
weight: 50
toc: true
description: Preserve column types for analysis when exporting integer columns with missing values.
nextstep: files/read/formats/parquet
aliases:
  - /dbms/dfe/formats/parquet/
  - /dbms-9.0/dfe/formats/parquet/
---

{{< dbms_since "v9.0.0" >}}

Choose Parquet when other SQL engines or analysis tools must read the column as an integer. The
example keeps `v` as an integer even with SQL NULLs. The output is columnar and uses Zstd compression.

| Prerequisites | Output file |
|---|---|
| Scalar readings · [Prepare `mixed.csv`](/dbms/files/export/getting-started/#prepare-export) | `out.parquet` |
| [Numeric arrays](#array-export) · [Create and populate `DOC_SENSOR`](/dbms/files/export/types/#sensor-example) | `sensor.parquet` |

If you ran [03-formats.sql](/assets/dbms-9.0/dfe/sql/03-formats.sql) for all formats, `out.parquet`
already exists. Skip COPY and start with [reading the file back](#read-the-file-with-dfq).

## Export mixed.csv {#export-mixed-csv}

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

With 0 rows, only the schema is stored.

## Read the file with DFQ {#read-the-file-with-dfq}

The file declares the integer type. You can omit CSV options such as `type.v=LONG` and `null_values=NULL`
when reading it back.

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.parquet',
              'format=parquet');
```

| rows_total | rows_valid | sum_v | avg_v |
|---:|---:|---:|---:|
| 4 | 3 | 30 | 10 |

Excluding the NULL, the mean of 10, 20, and 0 is 10. Compare it with the [source aggregate](/dbms/files/export/getting-started/#check-mixed-csv).

Requires Arrow. Parquet preserves SQL NULLs, DECIMAL precision and scale, and UTC timestamps in
nanoseconds. Convert unsupported expression results to supported scalar types before export.

## Check with Python in /srv/export {#check-with-python-in-srv-export}

In PyArrow, `v` is a list of four elements with `None` in the second position. Compare it with
the SQL result. [Install the verification packages](/dbms/files/export/formats/#check-all-eight-files)
and run this code in the output directory.

```python
import pyarrow.parquet as pq
table = pq.read_table('out.parquet')
values = table['v'].to_pylist()
print(values)
```

## Export and restore numeric arrays {#array-export}

In the [sensor exercise](/dbms/files/export/types/#sensor-example), run only `CREATE LOG TABLE DOC_SENSOR`
and the four INSERT statements. For a single format, run COPY followed by SELECT below. If SQL
script 10 in the [full array exercise](/dbms/files/export/#array-lab) already created the
file, run **only SELECT**.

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

Parquet LIST tracks validity for rows and individual elements. Use `to_pylist()` in PyArrow to
distinguish an empty list and the two types of NULL. The field metadata `machbase.cardinality`
gives the declared limit.

READ restores the element type and upper bound recorded by Machbase.

Run this in the directory containing the file.

```python
import pyarrow.parquet as pq

table = pq.read_table("sensor.parquet")
print(table.schema.field("a").metadata[b"machbase.cardinality"])
print(table["a"].to_pylist())
```

[Parquet input options](/dbms/files/read/formats/parquet/) · [Output format guides](/dbms/files/export/formats/)
· [Data types and NULL handling](/dbms/files/export/types/)
