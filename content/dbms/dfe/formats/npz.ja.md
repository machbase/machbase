---
type: docs
title: '13.4.7 NPZ'
weight: 70
toc: true
aliases:
  - /dbms-8.9/dfe/formats/npz/
---

{{< dbms_since "v8.9.0" >}}

列ごとのNPYをDEFLATEで圧縮したZIPファイル.

[13.1 はじめに](/ja/dbms/dfe/getting-started/) · [03-formats.sql](/assets/dbms-8.9/dfe/sql/03-formats.sql)

## mixed.csvの出力

```sql
COPY (
    SELECT id, v FROM READ('/srv/export/mixed.csv',
              'format=csv', 'header=true', 'null_values=NULL',
              'type.id=LONG', 'type.v=LONG')
    ORDER BY id
)
TO FILE '/srv/export/out.npz'
FORMAT NPZ;
```

```text
id.npy   [1, 2, 3, 4]
v.npy    [10., NaN, 20., 0.]
```

0行 → 空の配列

## DFQでの再照会

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.npz',
              'format=npz', 'arrays_as_columns=true',
              'nan_as_null=true');
```

期待値 → `4, 3, 30, 10`

vにNULLがあるためfloat64に昇格します。
`nan_as_null=true`でNULLを復元します。
通常のNaNも欠損扱いになります。
NULLを含む文字列にはParquetを使用してください。

`arrays_as_columns=true`は同じ長さの1次元スカラー配列専用です。`array=`と併用できません。idだけを読むには次の文を使います。別名にパス区切りを入れないでください。

```sql
SELECT * FROM READ('/srv/export/out.npz', 'format=npz', 'array=id');
```

## /srv/exportでPythonを使って確認

```python
import numpy as np
with np.load('out.npz', allow_pickle=False) as arrays:
    values = arrays['v'].tolist()
print(values)
```

[DFQ NPZ](/ja/dbms/dfq/formats/npz/) · [13.4 出力形式別の使い方](/ja/dbms/dfe/formats/) · [13.5 データ型とNULLの処理](/ja/dbms/dfe/types/)
