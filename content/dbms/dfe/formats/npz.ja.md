---
type: docs
title: '13.4.7 NPZ'
weight: 70
toc: true
aliases:
  - /dbms-9.0/dfe/formats/npz/
---

{{< dbms_since "v9.0.0" >}}

列ごとのNPYをDEFLATEで圧縮したZIPファイル.

[13.1 はじめに](/ja/dbms/dfe/getting-started/) · [03-formats.sql](/assets/dbms-9.0/dfe/sql/03-formats.sql)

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

通常の NPZ では `arrays_as_columns=true`
で同じ長さの1次元スカラー配列を列として結合します。`array=`と併用できません。idだけを読むには次の文を使います。別名にパス区切りを入れないでください。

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

## 数値配列の保存と復元 {#array-export}

[センサーの例](../../types/#sensor-example)の `DOC_SENSOR` テーブルと新しいファイルパスを使います。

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

配列ごとに値、オフセット、有効ビット、JSON スキーマの4メンバーを保持します。スカラーを含めて最大4,096メンバーです。0 始まりの行 i は
`values[offsets[i]:offsets[i+1]]` です。`i + offsets[i]` ビットは配列、続くビットは各要素の有効性を示します。

Machbase が記録した要素型と上限は READ が自動復元します。

ファイルのあるディレクトリで実行します。

```python
import numpy as np

with np.load("sensor.npz", allow_pickle=False) as data:
    print(data.files)
    print(data["__machbase_arrays0_v1_1_3_offsets"].tolist())
```

補助名は例の列順と上限に対応します。有効ビットの処理は[復元コード](/assets/dbms-9.0/dfe/python/verify_arrays.py)を参照してください。

[DFQ NPZ](/ja/dbms/dfq/formats/npz/) · [13.4 出力形式別の使い方](/ja/dbms/dfe/formats/) · [13.5 データ型とNULLの処理](/ja/dbms/dfe/types/)
