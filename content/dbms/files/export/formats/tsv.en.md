---
type: dbms
title: Export to TSV
weight: 20
toc: true
description: Export for a tab-delimited tool and compare aggregates using the same delimiter and missing-value marker.
nextstep: files/read/formats/tsv
aliases:
  - /dbms/dfe/formats/tsv/
  - /dbms-9.0/dfe/formats/tsv/
---

{{< dbms_since "v9.0.0" >}}

Choose TSV for command-line tools and analysis software that split columns on tabs. Commas inside
the file do not delimit columns. Splitting on arbitrary whitespace can damage quoted fields.

| Prerequisites | Output file |
|---|---|
| Scalar readings · [Prepare `mixed.csv`](/dbms/files/export/getting-started/#prepare-export) | `out.tsv` |
| [Numeric arrays](#array-export) · [Create and populate `DOC_SENSOR`](/dbms/files/export/types/#sensor-example) | `sensor.tsv` |

If you ran [03-formats.sql](/assets/dbms-9.0/dfe/sql/03-formats.sql) for all formats, `out.tsv`
already exists. Skip COPY and start with [reading the file back](#read-the-file-with-dfq).

## Export mixed.csv {#export-mixed-csv}

```sql
COPY (
    SELECT id, v FROM READ('/srv/export/mixed.csv',
              'format=csv', 'header=true', 'null_values=NULL',
              'type.id=LONG', 'type.v=LONG')
    ORDER BY id
)
TO FILE '/srv/export/out.tsv'
FORMAT TSV;
```

```text
"id"	"v"
1	10
2	NULL
3	20
4	0
```

With 0 rows, the file contains only the header.

## Read the file with DFQ {#read-the-file-with-dfq}

A single tab separates columns. Read `mixed.csv` with a comma delimiter and `out.tsv` with a tab delimiter.

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.tsv',
              'format=tsv', 'header=true', 'null_values=NULL',
              'type.id=LONG', 'type.v=LONG');
```

| rows_total | rows_valid | sum_v | avg_v |
|---:|---:|---:|---:|
| 4 | 3 | 30 | 10 |

Excluding the NULL, the mean of 10, 20, and 0 is 10. Compare it with the [source aggregate](/dbms/files/export/getting-started/#check-mixed-csv).

SQL NULL is unquoted. `"NULL"` represents the string NULL, and `""` is an empty string. Double
any quotation mark inside a quoted field. Set header and null_values when you read the example back.

Output is UTF-8 text with LF line endings. DECIMAL uses fixed-point notation, DATETIME uses UTC
ISO timestamps with 9 fractional digits, and binary values use lowercase hexadecimal. Invalid UTF-8
and nonfinite floating-point numbers raise errors before the file is saved.

## Check with Python in /srv/export {#check-with-python-in-srv-export}

This example sets the pandas delimiter to a tab. The second reading should be missing and the last
should be 0. [Install the verification packages](/dbms/files/export/formats/#check-all-eight-files)
and run the code in the output directory.

```python
import pandas as pd
df = pd.read_csv('out.tsv', sep='\t', keep_default_na=False, na_values=['NULL'])
values = df['v'].tolist()
print(values)
```

## Export and restore numeric arrays {#array-export}

In the [sensor exercise](/dbms/files/export/types/#sensor-example), run only `CREATE LOG TABLE DOC_SENSOR`
and the four INSERT statements. For a single format, run COPY followed by SELECT below. If SQL
script 10 in the [full array exercise](/dbms/files/export/#array-lab) already created the
file, run **only SELECT**.

```sql
COPY (SELECT id, a FROM DOC_SENSOR ORDER BY id)
TO FILE '/srv/export/sensor.tsv' FORMAT TSV;

SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.tsv', 'format=tsv',
    'header=true', 'null_values=NULL',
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

Each array is a quoted JSON array. A NULL array is an unquoted `NULL`. Read the header and set
`null_values=NULL`.

Match the case of the exported field. Select it with `project.a=a` and supply the original element
type and upper bound with `type.a=DOUBLE[3]`.

The resulting file contains these records.

```text
"id"	"a"
1	"[1,null,3]"
2	"[]"
3	NULL
4	"[1,2]"
```

[TSV input options](/dbms/files/read/formats/tsv/) · [Output format guides](/dbms/files/export/formats/)
· [Data types and NULL handling](/dbms/files/export/types/)
