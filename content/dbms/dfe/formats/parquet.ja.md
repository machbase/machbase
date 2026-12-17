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

## 数値配列の保存と復元 {#array-export}

[センサーの例](../../types/#sensor-example)の `DOC_SENSOR` テーブルと新しいファイルパスを使います。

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

Parquet LIST は行と要素の有効性を区別します。PyArrow の `to_pylist()` で空配列と2種類の NULL を確認できます。フィールドの
`machbase.cardinality` は宣言上限です。

Machbase が記録した要素型と上限は READ が自動復元します。

ファイルのあるディレクトリで実行します。

```python
import pyarrow.parquet as pq

table = pq.read_table("sensor.parquet")
print(table.schema.field("a").metadata[b"machbase.cardinality"])
print(table["a"].to_pylist())
```

[DFQ PARQUET](/ja/dbms/dfq/formats/parquet/) · [13.4 出力形式別の使い方](/ja/dbms/dfe/formats/) · [13.5 データ型とNULLの処理](/ja/dbms/dfe/types/)
