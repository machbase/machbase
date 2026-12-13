---
type: docs
title: '13.4.6 NPY'
weight: 60
toc: true
aliases:
  - /dbms-8.9/dfe/formats/npy/
---

{{< dbms_since "v8.9.0" >}}

各行が1レコードのリトルエンディアン、C順序の構造化配列.

[13.1 はじめに](/ja/dbms/dfe/getting-started/) · [03-formats.sql](/assets/dbms-8.9/dfe/sql/03-formats.sql)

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

[DFQ NPY](/ja/dbms/dfq/formats/npy/) · [13.4 出力形式別の使い方](/ja/dbms/dfe/formats/) · [13.5 データ型とNULLの処理](/ja/dbms/dfe/types/)
