---
type: docs
title: '13.4.1 CSV'
weight: 10
toc: true
aliases:
  - /dbms-9.0/dfe/formats/csv/
---

{{< dbms_since "v9.0.0" >}}

Spreadsheet exchange with comma-separated fields and a header.

[13.1 Getting started](/dbms/dfe/getting-started/) · [03-formats.sql](/assets/dbms-9.0/dfe/sql/03-formats.sql)

## Export mixed.csv

```sql
COPY (
    SELECT id, v FROM READ('/srv/export/mixed.csv',
              'format=csv', 'header=true', 'null_values=NULL',
              'type.id=LONG', 'type.v=LONG')
    ORDER BY id
)
TO FILE '/srv/export/out.csv'
FORMAT CSV;
```

```text
"id","v"
1,10
2,NULL
3,20
4,0
```

Zero rows → Header only

## Read the file with DFQ

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.csv',
              'format=csv', 'header=true', 'null_values=NULL',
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
df = pd.read_csv('out.csv', sep=',', keep_default_na=False, na_values=['NULL'])
values = df['v'].tolist()
print(values)
```

[DFQ CSV](/dbms/dfq/formats/csv/) · [13.4 Output formats](/dbms/dfe/formats/) · [13.5 Data types and NULLs](/dbms/dfe/types/)
