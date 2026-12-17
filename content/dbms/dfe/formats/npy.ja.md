---
type: docs
title: '13.4.6 NPY'
weight: 60
toc: true
aliases:
  - /dbms-9.0/dfe/formats/npy/
---

{{< dbms_since "v9.0.0" >}}

各行が1レコードのリトルエンディアン、C順序の構造化配列.

[13.1 はじめに](/ja/dbms/dfe/getting-started/) · [03-formats.sql](/assets/dbms-9.0/dfe/sql/03-formats.sql)

## mixed.csvの出力

```sql
COPY (
    SELECT id, v FROM READ('/srv/export/mixed.csv',
              'format=csv', 'header=true', 'null_values=NULL',
              'type.id=LONG', 'type.v=LONG')
    ORDER BY id
)
TO FILE '/srv/export/out.npy'
FORMAT NPY;
```

```text
shape (4,)
(id, v): (1, 10.), (2, NaN), (3, 20.), (4, 0.)
```

0行 → shape (0,)

## DFQでの再照会

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.npy',
              'format=npy', 'nan_as_null=true', 'type.v=LONG');
```

期待値 → `4, 3, 30, 10`

vにNULLがあるためfloat64に昇格します。
`nan_as_null=true`でNULLを復元します。
通常のNaNも欠損扱いになります。
NULLを含む文字列にはParquetを使用してください。

pickleを使わずにフィールド名で読みます。固定幅Unicodeは最長の値に合わせて全行の領域を確保します。バイナリ値は同じ長さにそろえます。

## /srv/exportでPythonを使って確認

```python
import numpy as np
rows = np.load('out.npy', allow_pickle=False)
values = rows['v'].tolist()
print(values)
```

## 数値配列の保存と復元 {#array-export}

[センサーの例](../../types/#sensor-example)の `DOC_SENSOR` テーブルと新しいファイルパスを使います。

```sql
COPY (SELECT id, a FROM DOC_SENSOR ORDER BY id)
TO FILE '/srv/export/sensor.npy' FORMAT NPY;

SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.npy', 'format=npy')
ORDER BY id;
```

| id | a | n |
|---:|---|---:|
| 1 | `[1,null,3]` | 3 |
| 2 | `[]` | 0 |
| 3 | `NULL` | NULL |
| 4 | `[1,2]` | 2 |

構造化配列では最長行に合わせてパディングします。長さ -1 は NULL、0 は空配列です。実際の長さだけ読み、有効ビットで要素の NULL
を復元します。配列ごとに3フィールドを使い、スカラーを含めて最大4,096フィールドです。

Machbase が記録した要素型と上限は READ が自動復元します。

ファイルのあるディレクトリで実行します。

```python
import numpy as np

data = np.load("sensor.npy", allow_pickle=False)
print(data.dtype.names)
print(data["__machbase_arrays0_v1_1_3"].tolist())
```

補助名は例の列順と上限に対応します。有効ビットの処理は[復元コード](/assets/dbms-9.0/dfe/python/verify_arrays.py)を参照してください。

[DFQ NPY](/ja/dbms/dfq/formats/npy/) · [13.4 出力形式別の使い方](/ja/dbms/dfe/formats/) · [13.5 データ型とNULLの処理](/ja/dbms/dfe/types/)
