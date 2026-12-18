---
type: dbms-v2
title: NPZ に出力する
weight: 70
toc: true
original: /ja/dbms/dfe/formats/npz/
description: 列ごとに配列を保存し、同じ位置の要素を 1 行の SQL データとして読み込みます。
nextstep: files/read/formats/npz
---

{{< dbms_since "v9.0.0" >}}

1 つの ZIP に各列を NPY メンバーとしてまとめ、DEFLATE で圧縮します。NumPy で列の順序に依存せず、名前でアクセスする場合に適しています。

| 必要なもの | 出力ファイル |
|---|---|
| スカラー測定値 · [`mixed.csv` の準備](/ja/dbms-v2/files/export/getting-started/#prepare-export) | `out.npz` |
| [数値配列](#array-export) · [`DOC_SENSOR` の作成と入力](/ja/dbms-v2/files/export/types/#sensor-example) | `sensor.npz` |

全形式の [03-formats.sql](/assets/dbms-9.0/dfe/sql/03-formats.sql) を実行した場合、`out.npz` はすでにあります。
COPY を繰り返さず、[ファイルの再読み込み](#read-the-file-with-dfq)から確認してください。

## mixed.csv の出力 {#export-mixed-csv}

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

入力が 0 行なら空配列

## DFQ での再照会 {#read-the-file-with-dfq}

`id.npy` と `v.npy` の 2 番目の要素が 1 行を作ります。`arrays_as_columns=true` でまとめて、`nan_as_null=true` で数値の欠損を復元します。

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.npz',
              'format=npz', 'arrays_as_columns=true',
              'nan_as_null=true');
```

| rows_total | rows_valid | sum_v | avg_v |
|---:|---:|---:|---:|
| 4 | 3 | 30 | 10 |

NULL を 1 件除いた 10、20、0 の平均は 10 です。[元データの集計](/ja/dbms-v2/files/export/getting-started/#check-mixed-csv)と照合します。

この例では `v` に NULL が含まれるので `float64` として保存されます。`nan_as_null=true` で NULL を復元します。
実際の NaN も欠損値として扱われる点に注意してください。NULL を含む文字列には [Parquet](/ja/dbms-v2/files/export/formats/parquet/) を使います。

一般の NPZ で `arrays_as_columns=true` は長さの等しい 1 次元のスカラー配列を列にまとめます。`array=` と併用するとエラーになります。
id だけを読むには次の SQL を実行します。別名にはパス区切り文字を入れないでください。

```sql
SELECT * FROM READ('/srv/export/out.npz', 'format=npz', 'array=id');
```

## /srv/export で Python を使って確認 {#check-with-python-in-srv-export}

Python では `arrays["v"]` で 1 列を選びます。すべてのメンバーを 1 行にまとめる SQL 例と比較してください。[検証用パッケージをインストール](/ja/dbms-v2/files/export/formats/#check-all-eight-files)してから出力先で実行します。

```python
import numpy as np
with np.load('out.npz', allow_pickle=False) as arrays:
    values = arrays['v'].tolist()
print(values)
```

## 数値配列の保存と復元 {#array-export}

[センサー実習](/ja/dbms-v2/files/export/types/#sensor-example)では `CREATE LOG TABLE DOC_SENSOR` と 4 件の INSERT だけを実行してください。
1 形式だけ確認するには、次の COPY と SELECT を順に実行します。[配列の一括実習](/ja/dbms-v2/files/export/#array-lab)の SQL 10 ですでにファイルを作成した場合は **SELECT だけ**を実行します。

```sql
COPY (SELECT id, a FROM DOC_SENSOR ORDER BY id)
TO FILE '/srv/export/sensor.npz' FORMAT NPZ;

SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.npz', 'format=npz',
    'arrays_as_columns=true')
ORDER BY id;
```

| id | a | n |
|---:|---|---:|
| 1 | `[1,null,3]` | 3 |
| 2 | `[]` | 0 |
| 3 | `NULL` | NULL |
| 4 | `[1,2]` | 2 |

配列ごとに値、開始位置、有効ビット、JSON スキーマの 4 メンバーを保存します。スカラーを含め最大 4,096 メンバーです。0 から数えた行 i の値は `values[offsets[i]:offsets[i+1]]` です。`i + offsets[i]` 番目のビットが配列の有効性、その次からは各要素の有効性を示します。

Machbase が記録した要素型と宣言上限は READ が自動で復元します。[特定の位置だけを読み込む例](/ja/dbms-v2/files/export/types/#numpy-fields)で、NULL の要素と長さが足りず位置が存在しない場合を区別します。

ファイルのあるディレクトリで実行します。

```python
import numpy as np

with np.load("sensor.npz", allow_pickle=False) as data:
    print(data.files)
    print(data["__machbase_arrays0_v1_1_3_offsets"].tolist())
```

補助名は例の列順と上限に対応します。有効ビットの処理は[復元コード](/assets/dbms-9.0/dfe/python/verify_arrays.py)を参照してください。

[NPZ の入力オプション](/ja/dbms-v2/files/read/formats/npz/) · [出力形式別の使い方](/ja/dbms-v2/files/export/formats/) · [データ型と NULL の扱い](/ja/dbms-v2/files/export/types/)
