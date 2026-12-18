---
type: dbms-v2
title: NPY に出力する
weight: 60
toc: true
original: /ja/dbms/dfe/formats/npy/
description: SQL の行を NumPy の構造化配列のレコードとして保存し、欠損を表す NaN を NULL に戻します。
nextstep: files/read/formats/npy
---

{{< dbms_since "v9.0.0" >}}

NumPy で配列を 1 つずつ読み込む場合に適しています。結果の 1 行が、リトルエンディアンの C 順構造化配列の 1 レコードになります。列ごとに独立した配列を保存する場合は [NPZ](/ja/dbms-v2/files/export/formats/npz/) を使用してください。

| 必要なもの | 出力ファイル |
|---|---|
| スカラー測定値 · [`mixed.csv` の準備](/ja/dbms-v2/files/export/getting-started/#prepare-export) | `out.npy` |
| [数値配列](#array-export) · [`DOC_SENSOR` の作成と入力](/ja/dbms-v2/files/export/types/#sensor-example) | `sensor.npy` |

全形式の [03-formats.sql](/assets/dbms-9.0/dfe/sql/03-formats.sql) を実行した場合、`out.npy` はすでにあります。
COPY を繰り返さず、[ファイルの再読み込み](#read-the-file-with-dfq)から確認してください。

## mixed.csv の出力 {#export-mixed-csv}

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

入力が 0 行なら配列の shape は (0,)

## DFQ での再照会 {#read-the-file-with-dfq}

ファイルの `shape (4,)` は 4 レコードを表します。`v` の 2 番目の要素は NaN なので、NULL として解釈してから LONG に戻します。

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.npy',
              'format=npy', 'nan_as_null=true', 'type.v=LONG');
```

| rows_total | rows_valid | sum_v | avg_v |
|---:|---:|---:|---:|
| 4 | 3 | 30 | 10 |

NULL を 1 件除いた 10、20、0 の平均は 10 です。[元データの集計](/ja/dbms-v2/files/export/getting-started/#check-mixed-csv)と照合します。

この例では `v` に NULL が含まれるので `float64` として保存されます。`nan_as_null=true` で NULL を復元します。
実際の NaN も欠損値として扱われる点に注意してください。NULL を含む文字列には [Parquet](/ja/dbms-v2/files/export/formats/parquet/) を使います。

pickle を使わずにフィールド名で読みます。固定幅 Unicode は最長の値に合わせて全行の領域を確保します。バイナリ値は同じ長さにそろえます。

## /srv/export で Python を使って確認 {#check-with-python-in-srv-export}

`rows["v"]` で同名のフィールドだけを選択します。2 番目の要素は浮動小数点の NaN、4 番目は 0 です。[検証用パッケージをインストール](/ja/dbms-v2/files/export/formats/#check-all-eight-files)してから出力先で実行します。

```python
import numpy as np
rows = np.load('out.npy', allow_pickle=False)
values = rows['v'].tolist()
print(values)
```

## 数値配列の保存と復元 {#array-export}

[センサー実習](/ja/dbms-v2/files/export/types/#sensor-example)では `CREATE LOG TABLE DOC_SENSOR` と 4 件の INSERT だけを実行してください。
1 形式だけ確認するには、次の COPY と SELECT を順に実行します。[配列の一括実習](/ja/dbms-v2/files/export/#array-lab)の SQL 10 ですでにファイルを作成した場合は **SELECT だけ**を実行します。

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

構造化配列では最長の行に合わせて空き位置を埋めます。長さフィールドが -1 なら NULL、0 なら空配列です。実際の長さだけ読み、有効ビットで NULL 要素を復元します。
配列ごとに 3 フィールドを使用し、スカラーを含めて最大 4,096 フィールドです。

Machbase が記録した要素型と宣言上限は READ が自動で復元します。[特定の位置だけを読み込む例](/ja/dbms-v2/files/export/types/#numpy-fields)で、NULL の要素と長さが足りず位置が存在しない場合を区別します。

ファイルのあるディレクトリで実行します。

```python
import numpy as np

data = np.load("sensor.npy", allow_pickle=False)
print(data.dtype.names)
print(data["__machbase_arrays0_v1_1_3"].tolist())
```

補助名は例の列順と上限に対応します。有効ビットの処理は[復元コード](/assets/dbms-9.0/dfe/python/verify_arrays.py)を参照してください。

[NPY の入力オプション](/ja/dbms-v2/files/read/formats/npy/) · [出力形式別の使い方](/ja/dbms-v2/files/export/formats/) · [データ型と NULL の扱い](/ja/dbms-v2/files/export/types/)
