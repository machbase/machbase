---
type: docs
title: '13.4.2 TSV'
weight: 20
toc: true
aliases:
  - /dbms-8.9/dfe/formats/tsv/
---

{{< dbms_since "v8.9.0" >}}

Tab-separated text with a header for command-line tools.

[13.1 Getting started](/dbms/dfe/getting-started/) · [03-formats.sql](/assets/dbms-8.9/dfe/sql/03-formats.sql)

## Export mixed.csv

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

Zero rows → Header only

## Read the file with DFQ

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.tsv',
              'format=tsv', 'header=true', 'null_values=NULL',
              'type.id=LONG', 'type.v=LONG');
```

Expected result → `4, 3, 30, 10`

SQL NULL is unquoted. The strings `"NULL"` and `""` represent literal NULL and the empty string.
Double a quote inside a quoted field. Include header and null_values when reading this sample.

UTF-8 text uses LF line endings. DECIMAL uses fixed-point notation, DATETIME uses UTC ISO
timestamps with nine fractional digits, and binary values use lowercase hex. Invalid UTF-8 or
non-finite floats cause an error before publication.

## Check with Python in /srv/export

```python
import pandas as pd
df = pd.read_csv('out.tsv', sep='\t', keep_default_na=False, na_values=['NULL'])
values = df['v'].tolist()
print(values)
```

[DFQ TSV](/dbms/dfq/formats/tsv/) · [13.4 Output formats](/dbms/dfe/formats/) · [13.5 Data types and NULLs](/dbms/dfe/types/)
