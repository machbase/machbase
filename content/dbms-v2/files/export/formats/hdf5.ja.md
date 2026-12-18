---
type: dbms-v2
title: HDF5 に出力する
weight: 80
toc: true
original: /ja/dbms/dfe/formats/hdf5/
description: 測定値を列ごとのデータセットに保存し、グループ全体または特定のデータセットを読み込みます。
nextstep: files/read/formats/hdf5
---

{{< dbms_since "v9.0.0" >}}

測定列を HDF5 内で名前別に参照したいときに適しています。`COPY` はルートグループ直下に同じ行次元を共有するデータセットを作成し、圧縮しないチャンク単位で保存します。

| 必要なもの | 出力ファイル |
|---|---|
| スカラー測定値 · [`mixed.csv` の準備](/ja/dbms-v2/files/export/getting-started/#prepare-export) | `out.h5` |
| [数値配列](#array-export) · [`DOC_SENSOR` の作成と入力](/ja/dbms-v2/files/export/types/#sensor-example) | `sensor.h5` |

全形式の [03-formats.sql](/assets/dbms-9.0/dfe/sql/03-formats.sql) を実行した場合、`out.h5` はすでにあります。
COPY を繰り返さず、[ファイルの再読み込み](#read-the-file-with-dfq)から確認してください。

## mixed.csv の出力 {#export-mixed-csv}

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

入力が 0 行ならデータセットは空

## DFQ での再照会 {#read-the-file-with-dfq}

`/row_0` は行の次元を示します。結果全体には `group=/`、測定値の列だけを選ぶには `dataset=/v` を指定します。

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.h5',
              'format=hdf5', 'group=/', 'nan_as_null=true',
              'fill_value_as_null=true');
```

| rows_total | rows_valid | sum_v | avg_v |
|---:|---:|---:|---:|
| 4 | 3 | 30 | 10 |

NULL を 1 件除いた 10、20、0 の平均は 10 です。[元データの集計](/ja/dbms-v2/files/export/getting-started/#check-mixed-csv)と照合します。

この例では `v` に NULL が含まれるので `float64` として保存されます。`nan_as_null=true` で NULL を復元します。
実際の NaN も欠損値として扱われる点に注意してください。NULL を含む文字列には [Parquet](/ja/dbms-v2/files/export/formats/parquet/) を使います。

HDF5 への対応が必要です。グループの照会はデータセット名順なので、必要な順に SELECT で列を指定します。v だけを読むには `group=/` の代わりに `dataset=/v` を使います。名前にスラッシュを入れないでください。

```sql
SELECT COUNT(v) FROM READ('/srv/export/out.h5', 'format=hdf5',
    'dataset=/v', 'names=v', 'nan_as_null=true');
```

## /srv/export で Python を使って確認 {#check-with-python-in-srv-export}

h5py ではファイルのルートから `v` データセットだけを選びます。NaN の位置が元の NULL と一致するか確認してください。[検証用パッケージをインストール](/ja/dbms-v2/files/export/formats/#check-all-eight-files)してから、出力先ディレクトリで実行します。

```python
import h5py
with h5py.File('out.h5', 'r') as h5:
    values = h5['v'][:].tolist()
print(values)
```

## 数値配列の保存と復元 {#array-export}

[センサー実習](/ja/dbms-v2/files/export/types/#sensor-example)では `CREATE LOG TABLE DOC_SENSOR` と 4 件の INSERT だけを実行してください。
1 形式だけ確認するには、次の COPY と SELECT を順に実行します。[配列の一括実習](/ja/dbms-v2/files/export/#array-lab)の SQL 10 ですでにファイルを作成した場合は **SELECT だけ**を実行します。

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

列ごとに 1 次元のデータセットを作成します。NULL でない配列が 1 つ以上あり、その長さがすべて同じ正の値なら ARRAY を使います。長さが異なるとき、空配列を含むとき、全体が NULL のとき、0 行のときは VLEN を使います。

`machbase.validity` が `all` ならすべての値が有効です。それ以外では、属性が指すマスクを読みます。各行の先頭バイトは配列自体の有効性を示します。
以降のバイトは下位ビットから 1 要素に 1 ビットずつ使い、1 が有効な値を表します。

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

[HDF5 の入力オプション](/ja/dbms-v2/files/read/formats/hdf5/) · [出力形式別の使い方](/ja/dbms-v2/files/export/formats/) · [データ型と NULL の扱い](/ja/dbms-v2/files/export/types/)
