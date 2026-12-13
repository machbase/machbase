---
type: docs
title: '13.4.5 PARQUET'
weight: 50
toc: true
aliases:
  - /dbms-9.0/dfe/formats/parquet/
---

{{< dbms_since "v9.0.0" >}}

分析用に型を保持しZstdで圧縮する列形式.

[13.1 はじめに](/ja/dbms/dfe/getting-started/) · [03-formats.sql](/assets/dbms-9.0/dfe/sql/03-formats.sql)

## mixed.csvの出力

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

0行 → スキーマのみ

## DFQでの再照会

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.parquet',
              'format=parquet');
```

期待値 → `4, 3, 30, 10`

Arrowが必要です。SQL NULL、DECIMALの精度とスケール、UTCナノ秒時刻を保持します。未対応の式の結果は出力前に対応するスカラー型に変換してください。

## /srv/exportでPythonを使って確認

```python
import pyarrow.parquet as pq
table = pq.read_table('out.parquet')
values = table['v'].to_pylist()
print(values)
```

[DFQ PARQUET](/ja/dbms/dfq/formats/parquet/) · [13.4 出力形式別の使い方](/ja/dbms/dfe/formats/) · [13.5 データ型とNULLの処理](/ja/dbms/dfe/types/)
