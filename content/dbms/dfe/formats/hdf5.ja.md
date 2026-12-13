---
type: docs
title: '13.4.8 HDF5'
weight: 80
toc: true
aliases:
  - /dbms-8.9/dfe/formats/hdf5/
---

{{< dbms_since "v8.9.0" >}}

ルートグループで行次元を共有する非圧縮のチャンク化データセット.

[13.1 はじめに](/ja/dbms/dfe/getting-started/) · [03-formats.sql](/assets/dbms-8.9/dfe/sql/03-formats.sql)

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

[DFQ HDF5](/ja/dbms/dfq/formats/hdf5/) · [13.4 出力形式別の使い方](/ja/dbms/dfe/formats/) · [13.5 データ型とNULLの処理](/ja/dbms/dfe/types/)
