---
type: docs
title: '13.4.8 HDF5'
weight: 80
toc: true
aliases:
  - /dbms-9.0/dfe/formats/hdf5/
---

{{< dbms_since "v9.0.0" >}}

ルートグループで行次元を共有する非圧縮のチャンク化データセット.

[13.1 はじめに](/ja/dbms/dfe/getting-started/) · [03-formats.sql](/assets/dbms-9.0/dfe/sql/03-formats.sql)

## mixed.csvの出力

```sql
COPY (
    SELECT id, v FROM READ('/srv/export/mixed.csv',
              'format=csv', 'header=true', 'null_values=NULL',
              'type.id=LONG', 'type.v=LONG')
    ORDER BY id
)
TO FILE '/srv/export/out.h5'
FORMAT HDF5;
```

```text
/row_0    (dimension scale)
/id       [1, 2, 3, 4]
/v        [10., NaN, 20., 0.]
```

0行 → 空のデータセット

## DFQでの再照会

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.h5',
              'format=hdf5', 'group=/', 'nan_as_null=true',
              'fill_value_as_null=true');
```

期待値 → `4, 3, 30, 10`

vにNULLがあるためfloat64に昇格します。
`nan_as_null=true`でNULLを復元します。
通常のNaNも欠損扱いになります。
NULLを含む文字列にはParquetを使用してください。

HDF5対応が必要です。
グループ照会はデータセット名順なので、必要な順にSELECTで列を指定します。
vのみを読む場合は`group=/`の代わりに`dataset=/v`を使います。
名前にスラッシュを入れないでください。

```sql
SELECT COUNT(v) FROM READ('/srv/export/out.h5', 'format=hdf5',
    'dataset=/v', 'names=v', 'nan_as_null=true');
```

## /srv/exportでPythonを使って確認

```python
import h5py
with h5py.File('out.h5', 'r') as h5:
    values = h5['v'][:].tolist()
print(values)
```

## 数値配列の保存と復元 {#array-export}

[センサーの例](../../types/#sensor-example)の `DOC_SENSOR` テーブルと新しいファイルパスを使います。

```sql
COPY (SELECT id, a FROM DOC_SENSOR ORDER BY id)
TO FILE '/srv/export/sensor.h5' FORMAT HDF5;

SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.h5', 'format=hdf5',
    'group=/')
ORDER BY id;
```

| id | a | n |
|---:|---|---:|
| 1 | `[1,null,3]` | 3 |
| 2 | `[]` | 0 |
| 3 | `NULL` | NULL |
| 4 | `[1,2]` | 2 |

列ごとに1次元データセットを作ります。非 NULL 配列が1つ以上あり、長さがすべて同じ正の値なら ARRAY です。長さが異なる場合、空配列を含む場合、全行 NULL または0行の場合は VLEN です。

`machbase.validity` が `all` なら全値が有効です。それ以外は属性が指すマスクを読みます。各行の先頭バイトは配列の有効性、以降は下位ビットから要素ごとに1ビットを使い、1 が有効です。

Machbase が記録した要素型と上限は READ が自動復元します。

ファイルのあるディレクトリで実行します。

```python
import h5py
import numpy as np

with h5py.File("sensor.h5") as f:
    a = f["a"]
    path = a.attrs["machbase.validity"]
    for i, values in enumerate(a):
        result = values.tolist()
        if path != b"all":
            mask = f[path][i]
            bits = np.unpackbits(mask[1:], bitorder="little")
            result = [x if b else None for x, b in zip(result, bits)] if mask[0] else None
        print(f["id"][i], result)
```

[DFQ HDF5](/ja/dbms/dfq/formats/hdf5/) · [13.4 出力形式別の使い方](/ja/dbms/dfe/formats/) · [13.5 データ型とNULLの処理](/ja/dbms/dfe/types/)
